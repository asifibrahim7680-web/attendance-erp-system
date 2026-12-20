import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { and, desc, eq, ilike, or, sql } from 'drizzle-orm';
import { createServer as createViteServer } from 'vite';
import { db } from './src/db/index.ts';
import {
  adminRequests,
  attendanceRecords,
  attendanceSessions,
  auditLogs,
  correctionRequests,
  departments,
  exams,
  facultyDirectory,
  feeLedger,
  institutionSettings,
  notificationReads,
  notifications,
  parentAlerts,
  students,
  subjects,
  timetableSlots,
  users,
} from './src/db/schema.ts';
import { ensureDatabaseSeeded } from './src/db/seed.ts';
import {
  normalizeRole,
  requireAuth,
  requireRole,
  type AuthRequest,
  type UserRole,
} from './src/middleware/auth.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env['PORT'] || 3000);
const IS_PROD = process.env['NODE_ENV'] === 'production';

const VALID_ATTENDANCE = new Set(['Present', 'Absent', 'Late', 'On Duty']);
const VALID_SESSION_TYPES = new Set(['morning', 'afternoon']);

function csvCell(value: unknown): string {
  const raw = String(value ?? '');
  // Neutralize spreadsheet formula injection
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

async function writeAuditLog(
  req: AuthRequest,
  action: string,
  entityType: string,
  entityId: string | number,
  details: string,
) {
  try {
    await db.insert(auditLogs).values({
      actorUserId: req.dbUser?.id ?? null,
      actorEmail: req.dbUser?.email ?? 'unknown',
      actorRole: req.dbUser?.role ?? 'unknown',
      action,
      entityType,
      entityId: String(entityId),
      details,
    });
  } catch (err) {
    console.error('Audit log insert failed:', err);
  }
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  // Minimal health check (no internal DB details)
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  // Lazily ensure seed data once on first authenticated API hit (no startup DB probe)
  app.use('/api', async (req, res, next) => {
    if (req.path === '/health') return next();
    try {
      await ensureDatabaseSeeded();
      next();
    } catch (error) {
      console.error('Database initialization error:', error);
      res.status(503).json({ error: 'Database temporarily unavailable. Please try again.' });
    }
  });

  // Current authenticated profile
  app.get('/api/me', requireAuth, async (req: AuthRequest, res) => {
    res.json({ user: req.dbUser });
  });

  // Role-scoped bootstrap payload
  app.get('/api/bootstrap', requireAuth, async (req: AuthRequest, res) => {
    try {
      const currentUser = req.dbUser!;
      const [
        deptRows,
        settingsRows,
        subjectRows,
        notifRows,
        readRows,
        timetableRows,
        examRows,
        lockedSessions,
      ] = await Promise.all([
        db.select().from(departments).orderBy(departments.id),
        db.select().from(institutionSettings).limit(1),
        db
          .select({
            id: subjects.id,
            code: subjects.code,
            name: subjects.name,
            semester: subjects.semester,
            credits: subjects.credits,
            facultyName: subjects.facultyName,
            departmentCode: departments.code,
          })
          .from(subjects)
          .innerJoin(departments, eq(subjects.departmentId, departments.id))
          .orderBy(subjects.code),
        db.select().from(notifications).orderBy(desc(notifications.createdAt)).limit(40),
        db
          .select({ notificationId: notificationReads.notificationId })
          .from(notificationReads)
          .where(eq(notificationReads.userId, currentUser.id)),
        db
          .select({
            id: timetableSlots.id,
            dayOfWeek: timetableSlots.dayOfWeek,
            timeSlot: timetableSlots.timeSlot,
            subjectCode: timetableSlots.subjectCode,
            subjectName: timetableSlots.subjectName,
            semester: timetableSlots.semester,
            section: timetableSlots.section,
            room: timetableSlots.room,
            sessionType: timetableSlots.sessionType,
            facultyName: timetableSlots.facultyName,
            status: timetableSlots.status,
            departmentCode: departments.code,
          })
          .from(timetableSlots)
          .innerJoin(departments, eq(timetableSlots.departmentId, departments.id))
          .orderBy(timetableSlots.id),
        db
          .select({
            id: exams.id,
            subjectCode: exams.subjectCode,
            subjectName: exams.subjectName,
            semester: exams.semester,
            examDate: exams.examDate,
            examTime: exams.examTime,
            hall: exams.hall,
            status: exams.status,
            departmentCode: departments.code,
          })
          .from(exams)
          .innerJoin(departments, eq(exams.departmentId, departments.id))
          .orderBy(exams.id),
        db
          .select({
            id: attendanceSessions.id,
            subjectCode: subjects.code,
            subjectName: subjects.name,
            semester: attendanceSessions.semester,
            section: attendanceSessions.section,
            sessionDate: attendanceSessions.sessionDate,
            sessionType: attendanceSessions.sessionType,
            status: attendanceSessions.status,
            lockedAt: attendanceSessions.lockedAt,
            facultyName: attendanceSessions.facultyName,
          })
          .from(attendanceSessions)
          .innerJoin(subjects, eq(attendanceSessions.subjectId, subjects.id))
          .where(eq(attendanceSessions.status, 'locked'))
          .orderBy(desc(attendanceSessions.lockedAt))
          .limit(8),
      ]);

      const readSet = new Set(readRows.map((r) => r.notificationId));
      const formattedNotifications = notifRows
        .filter((n) => n.audience === 'all' || n.audience === currentUser.role || currentUser.role === 'super_admin')
        .map((n) => ({
          id: n.id,
          title: n.title,
          body: n.body,
          type: n.type,
          audience: n.audience,
          read: readSet.has(n.id),
          createdAt: n.createdAt,
        }));

      // Aggregate counts for recent locked sessions
      const recentSubmissions = await Promise.all(
        lockedSessions.map(async (s) => {
          const recs = await db
            .select({ status: attendanceRecords.status })
            .from(attendanceRecords)
            .where(eq(attendanceRecords.sessionId, s.id));
          const total = recs.length;
          const present = recs.filter((r) => r.status === 'Present' || r.status === 'On Duty').length;
          return {
            id: s.id,
            label: `${s.subjectCode} • Sem ${s.semester}${s.section}`,
            present,
            total,
            sessionDate: s.sessionDate,
            sessionType: s.sessionType,
            lockedAt: s.lockedAt,
            status: 'Locked' as const,
          };
        }),
      );

      // Role-scoped requests, corrections, fees, and student overview
      const isStaff = ['super_admin', 'hod', 'faculty'].includes(currentUser.role);
      const isLeader = ['super_admin', 'hod'].includes(currentUser.role);

      const adminReqRows = currentUser.role === 'super_admin' || currentUser.role === 'hod'
        ? await db.select().from(adminRequests).orderBy(desc(adminRequests.id))
        : [];

      const correctionRows = isStaff
        ? await db
            .select({
              id: correctionRequests.id,
              requestCode: correctionRequests.requestCode,
              facultyName: correctionRequests.facultyName,
              subjectCode: correctionRequests.subjectCode,
              sectionLabel: correctionRequests.sectionLabel,
              dateLabel: correctionRequests.dateLabel,
              studentRoll: correctionRequests.studentRoll,
              requestedStatus: correctionRequests.requestedStatus,
              summary: correctionRequests.summary,
              status: correctionRequests.status,
              departmentCode: departments.code,
              createdAt: correctionRequests.createdAt,
            })
            .from(correctionRequests)
            .innerJoin(departments, eq(correctionRequests.departmentId, departments.id))
            .orderBy(desc(correctionRequests.id))
        : [];

      const lowAttendanceStudents = isLeader
        ? await db
            .select({
              id: students.id,
              rollNo: students.rollNo,
              fullName: students.fullName,
              semester: students.semester,
              section: students.section,
              attendancePct: students.attendancePct,
              parentName: students.parentName,
              parentEmail: students.parentEmail,
              departmentCode: departments.code,
            })
            .from(students)
            .innerJoin(departments, eq(students.departmentId, departments.id))
            .where(sql`${students.attendancePct} < ${settingsRows[0]?.attendanceThreshold ?? 75}`)
            .orderBy(students.attendancePct)
        : [];

      const feeRows = isLeader || currentUser.role === 'student' || currentUser.role === 'parent'
        ? await db
            .select({
              id: feeLedger.id,
              receiptCode: feeLedger.receiptCode,
              term: feeLedger.term,
              amount: feeLedger.amount,
              dueDate: feeLedger.dueDate,
              status: feeLedger.status,
              paidAt: feeLedger.paidAt,
              rollNo: students.rollNo,
              studentName: students.fullName,
              departmentCode: departments.code,
            })
            .from(feeLedger)
            .innerJoin(students, eq(feeLedger.studentId, students.id))
            .innerJoin(departments, eq(students.departmentId, departments.id))
            .orderBy(feeLedger.id)
        : [];

      const alertRows = isLeader
        ? await db.select({ studentId: parentAlerts.studentId }).from(parentAlerts)
        : [];
      const notifiedStudentIds = Array.from(new Set(alertRows.map((a) => a.studentId)));

      const studentCountRow = await db.select({ count: sql<number>`count(*)::int` }).from(students);
      const facultyCountRow = await db.select({ count: sql<number>`count(*)::int` }).from(facultyDirectory);

      // Today's session aggregate across real attendance_records
      const todayRecs = await db
        .select({ status: attendanceRecords.status })
        .from(attendanceRecords)
        .innerJoin(attendanceSessions, eq(attendanceRecords.sessionId, attendanceSessions.id))
        .where(eq(attendanceSessions.sessionDate, '2026-12-20'));

      const todayCounts = {
        present: todayRecs.filter((r) => r.status === 'Present').length,
        absent: todayRecs.filter((r) => r.status === 'Absent').length,
        late: todayRecs.filter((r) => r.status === 'Late').length,
        onDuty: todayRecs.filter((r) => r.status === 'On Duty').length,
        totalRecords: todayRecs.length,
      };

      const settings = settingsRows[0] ?? {
        id: 1,
        academicYear: 'AY 2026–27',
        attendanceThreshold: 75,
        autoLockMinutes: 30,
        parentSmsAlerts: true,
        sessionTimeoutMinutes: 30,
      };

      res.json({
        user: currentUser,
        departments: deptRows,
        subjects: subjectRows,
        notifications: formattedNotifications,
        timetable: timetableRows,
        exams: examRows,
        recentSubmissions,
        adminRequests: adminReqRows,
        correctionRequests: correctionRows,
        lowAttendanceStudents,
        notifiedStudentIds,
        fees: currentUser.role === 'student' || currentUser.role === 'parent'
          ? feeRows.filter((f) => f.rollNo === (currentUser.rollNo ?? '24CS101'))
          : feeRows,
        settings,
        stats: {
          enrolledStudentRows: studentCountRow[0]?.count ?? 0,
          facultyDirectoryRows: facultyCountRow[0]?.count ?? 0,
          todayCounts,
          totalLockedSessions: lockedSessions.length,
        },
      });
    } catch (error) {
      console.error('Bootstrap error:', error);
      res.status(500).json({ error: 'Failed to load workspace data.' });
    }
  });

  // Students management (RBAC: staff only for full list)
  app.get('/api/students', requireAuth, requireRole('super_admin', 'hod', 'faculty'), async (req: AuthRequest, res) => {
    try {
      const search = String(req.query['search'] ?? '').trim();
      const deptCode = String(req.query['department'] ?? '').trim();

      const conditions = [];
      if (deptCode && deptCode !== 'ALL') {
        conditions.push(eq(departments.code, deptCode));
      }
      if (search) {
        conditions.push(
          or(
            ilike(students.fullName, `%${search}%`),
            ilike(students.rollNo, `%${search}%`),
            ilike(students.email, `%${search}%`),
          ),
        );
      }

      const rows = await db
        .select({
          id: students.id,
          rollNo: students.rollNo,
          fullName: students.fullName,
          semester: students.semester,
          section: students.section,
          email: students.email,
          phone: students.phone,
          parentName: students.parentName,
          parentEmail: students.parentEmail,
          attendancePct: students.attendancePct,
          feeStatus: students.feeStatus,
          departmentCode: departments.code,
          departmentName: departments.shortName,
        })
        .from(students)
        .innerJoin(departments, eq(students.departmentId, departments.id))
        .where(conditions.length ? and(...conditions) : undefined)
        .orderBy(students.rollNo);

      res.json({ students: rows });
    } catch (error) {
      console.error('Failed to fetch students:', error);
      res.status(500).json({ error: 'Failed to load students.' });
    }
  });

  app.post('/api/students', requireAuth, requireRole('super_admin', 'hod'), async (req: AuthRequest, res) => {
    try {
      const { rollNo, fullName, departmentCode, semester, section, email, phone, parentName, parentEmail } = req.body ?? {};
      if (!rollNo || !fullName || !departmentCode || !semester || !section || !email) {
        res.status(400).json({ error: 'Missing required student fields.' });
        return;
      }
      const [dept] = await db
        .select()
        .from(departments)
        .where(eq(departments.code, String(departmentCode).trim().toUpperCase()))
        .limit(1);
      if (!dept) {
        res.status(400).json({ error: 'Invalid department code.' });
        return;
      }

      const [created] = await db
        .insert(students)
        .values({
          rollNo: String(rollNo).trim().toUpperCase(),
          fullName: String(fullName).trim(),
          departmentId: dept.id,
          semester: Number(semester),
          section: String(section).trim().toUpperCase(),
          email: String(email).trim().toLowerCase(),
          phone: String(phone || '+91 98400 00000').trim(),
          parentName: String(parentName || 'Guardian').trim(),
          parentEmail: String(parentEmail || 'guardian@parent.sxiet.edu').trim().toLowerCase(),
          attendancePct: 100.0,
          feeStatus: 'Pending',
        })
        .returning();

      await writeAuditLog(req, 'STUDENT_CREATED', 'student', created.rollNo, `Enrolled ${created.fullName} in ${dept.code} Sem ${created.semester}${created.section}`);
      res.status(201).json({ student: { ...created, departmentCode: dept.code } });
    } catch (error: unknown) {
      const pgCode = (error as { code?: string; cause?: { code?: string } })?.code || (error as { cause?: { code?: string } })?.cause?.code;
      if (pgCode === '23505') {
        res.status(409).json({ error: 'A student with this roll number already exists.' });
        return;
      }
      console.error('Failed to add student:', error);
      res.status(500).json({ error: 'Failed to enroll student.' });
    }
  });

  // Faculty directory
  app.get('/api/faculty', requireAuth, requireRole('super_admin', 'hod', 'faculty'), async (_req, res) => {
    try {
      const rows = await db
        .select({
          id: facultyDirectory.id,
          facultyCode: facultyDirectory.facultyCode,
          fullName: facultyDirectory.fullName,
          designation: facultyDirectory.designation,
          email: facultyDirectory.email,
          subjectsCsv: facultyDirectory.subjectsCsv,
          status: facultyDirectory.status,
          classesCount: facultyDirectory.classesCount,
          departmentCode: departments.code,
          departmentName: departments.shortName,
        })
        .from(facultyDirectory)
        .innerJoin(departments, eq(facultyDirectory.departmentId, departments.id))
        .orderBy(facultyDirectory.facultyCode);

      res.json({ faculty: rows });
    } catch (error) {
      console.error('Failed to fetch faculty:', error);
      res.status(500).json({ error: 'Failed to load faculty directory.' });
    }
  });

  app.post('/api/faculty', requireAuth, requireRole('super_admin', 'hod'), async (req: AuthRequest, res) => {
    try {
      const { facultyCode, fullName, departmentCode, designation, email, subjectsCsv } = req.body ?? {};
      if (!facultyCode || !fullName || !departmentCode || !designation || !email) {
        res.status(400).json({ error: 'Missing required faculty fields.' });
        return;
      }
      const [dept] = await db
        .select()
        .from(departments)
        .where(eq(departments.code, String(departmentCode).trim().toUpperCase()))
        .limit(1);
      if (!dept) {
        res.status(400).json({ error: 'Invalid department code.' });
        return;
      }
      const [created] = await db
        .insert(facultyDirectory)
        .values({
          facultyCode: String(facultyCode).trim().toUpperCase(),
          fullName: String(fullName).trim(),
          departmentId: dept.id,
          designation: String(designation).trim(),
          email: String(email).trim().toLowerCase(),
          subjectsCsv: String(subjectsCsv || '').trim(),
          status: 'On Duty',
          classesCount: 2,
        })
        .returning();

      await writeAuditLog(req, 'FACULTY_CREATED', 'faculty', created.facultyCode, `Added ${created.fullName} (${dept.code})`);
      res.status(201).json({ faculty: { ...created, departmentCode: dept.code } });
    } catch (error: unknown) {
      const pgCode = (error as { code?: string; cause?: { code?: string } })?.code || (error as { cause?: { code?: string } })?.cause?.code;
      if (pgCode === '23505') {
        res.status(409).json({ error: 'Faculty code or email already exists.' });
        return;
      }
      console.error('Failed to add faculty:', error);
      res.status(500).json({ error: 'Failed to add faculty member.' });
    }
  });

  // Attendance session fetch/create (prevents duplicate sessions via UNIQUE index)
  app.get('/api/attendance/session', requireAuth, requireRole('super_admin', 'hod', 'faculty'), async (req: AuthRequest, res) => {
    try {
      const departmentCode = String(req.query['departmentCode'] || 'CSE').trim().toUpperCase();
      const semester = Number(req.query['semester'] || 5);
      const section = String(req.query['section'] || 'A').trim().toUpperCase();
      const subjectCode = String(req.query['subjectCode'] || 'CS501').trim().toUpperCase();
      const sessionDate = String(req.query['date'] || '2026-12-20').trim();
      const sessionType = String(req.query['sessionType'] || 'afternoon').trim().toLowerCase();

      if (!VALID_SESSION_TYPES.has(sessionType)) {
        res.status(400).json({ error: 'Invalid session type.' });
        return;
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(sessionDate)) {
        res.status(400).json({ error: 'Invalid date format (expected YYYY-MM-DD).' });
        return;
      }

      const [dept] = await db.select().from(departments).where(eq(departments.code, departmentCode)).limit(1);
      const [subj] = await db.select().from(subjects).where(eq(subjects.code, subjectCode)).limit(1);

      if (!dept || !subj) {
        res.status(404).json({ error: 'Department or subject not found.' });
        return;
      }

      // Find or create session atomically
      const existing = await db
        .select()
        .from(attendanceSessions)
        .where(
          and(
            eq(attendanceSessions.subjectId, subj.id),
            eq(attendanceSessions.semester, semester),
            eq(attendanceSessions.section, section),
            eq(attendanceSessions.sessionDate, sessionDate),
            eq(attendanceSessions.sessionType, sessionType),
          ),
        )
        .limit(1);

      let session = existing[0];
      if (!session) {
        const [inserted] = await db
          .insert(attendanceSessions)
          .values({
            departmentId: dept.id,
            subjectId: subj.id,
            facultyUserId: req.dbUser!.id,
            facultyName: req.dbUser!.fullName,
            semester,
            section,
            sessionDate,
            sessionType,
            status: 'draft',
          })
          .onConflictDoNothing()
          .returning();

        session = inserted ?? (
          await db
            .select()
            .from(attendanceSessions)
            .where(
              and(
                eq(attendanceSessions.subjectId, subj.id),
                eq(attendanceSessions.semester, semester),
                eq(attendanceSessions.section, section),
                eq(attendanceSessions.sessionDate, sessionDate),
                eq(attendanceSessions.sessionType, sessionType),
              ),
            )
            .limit(1)
        )[0];
      }

      // Load enrolled students for that department/semester/section (fallback to CSE Sem 5A sample if new combo empty)
      let roster = await db
        .select()
        .from(students)
        .where(
          and(
            eq(students.departmentId, dept.id),
            eq(students.semester, semester),
            eq(students.section, section),
          ),
        )
        .orderBy(students.rollNo);

      if (roster.length === 0) {
        roster = await db
          .select()
          .from(students)
          .where(eq(students.departmentId, dept.id))
          .orderBy(students.rollNo)
          .limit(10);
      }

      // Load existing attendance records for this session
      const existingRecs = await db
        .select()
        .from(attendanceRecords)
        .where(eq(attendanceRecords.sessionId, session.id));
      const recMap = new Map(existingRecs.map((r) => [r.studentId, r.status]));

      // Ensure every roster row has a status returned
      const rows = roster.map((s) => ({
        studentId: s.id,
        rollNo: s.rollNo,
        fullName: s.fullName,
        status: (recMap.get(s.id) ?? 'Present') as 'Present' | 'Absent' | 'Late' | 'On Duty',
      }));

      res.json({
        session: {
          id: session.id,
          departmentCode: dept.code,
          departmentName: dept.name,
          subjectCode: subj.code,
          subjectName: subj.name,
          semester: session.semester,
          section: session.section,
          sessionDate: session.sessionDate,
          sessionType: session.sessionType,
          status: session.status,
          lockedAt: session.lockedAt,
          lastSavedAt: session.lastSavedAt,
          facultyName: session.facultyName,
        },
        rows,
      });
    } catch (error) {
      console.error('Failed to load attendance session:', error);
      res.status(500).json({ error: 'Failed to load attendance session.' });
    }
  });

  // Save draft attendance records (transactional upsert prevents duplicates)
  app.put('/api/attendance/session/:id/records', requireAuth, requireRole('super_admin', 'hod', 'faculty'), async (req: AuthRequest, res) => {
    try {
      const sessionId = Number(req.params['id']);
      if (!Number.isInteger(sessionId) || sessionId <= 0) {
        res.status(400).json({ error: 'Invalid session ID.' });
        return;
      }

      const [session] = await db
        .select()
        .from(attendanceSessions)
        .where(eq(attendanceSessions.id, sessionId))
        .limit(1);

      if (!session) {
        res.status(404).json({ error: 'Attendance session not found.' });
        return;
      }
      if (session.status === 'locked') {
        res.status(409).json({ error: 'This session is locked. Submit a correction request to the HOD for any changes.' });
        return;
      }

      const records = Array.isArray(req.body?.records) ? req.body.records : [];
      if (records.length === 0) {
        res.status(400).json({ error: 'No attendance records provided.' });
        return;
      }

      for (const rec of records) {
        if (!Number.isInteger(Number(rec.studentId)) || !VALID_ATTENDANCE.has(String(rec.status))) {
          res.status(400).json({ error: 'Invalid attendance status or student ID.' });
          return;
        }
      }

      const now = new Date();
      await db.transaction(async (tx) => {
        for (const rec of records) {
          await tx
            .insert(attendanceRecords)
            .values({
              sessionId,
              studentId: Number(rec.studentId),
              status: String(rec.status),
              updatedByUserId: req.dbUser!.id,
              updatedAt: now,
            })
            .onConflictDoUpdate({
              target: [attendanceRecords.sessionId, attendanceRecords.studentId],
              set: {
                status: String(rec.status),
                updatedByUserId: req.dbUser!.id,
                updatedAt: now,
              },
            });
        }
        await tx
          .update(attendanceSessions)
          .set({ lastSavedAt: now })
          .where(eq(attendanceSessions.id, sessionId));
      });

      await writeAuditLog(req, 'ATTENDANCE_DRAFT_SAVED', 'attendance_session', sessionId, `Saved draft for ${records.length} students`);
      res.json({ saved: true, lastSavedAt: now.toISOString() });
    } catch (error) {
      console.error('Failed to save attendance draft:', error);
      res.status(500).json({ error: 'Failed to save attendance draft.' });
    }
  });

  // Submit & lock attendance session atomically
  app.post('/api/attendance/session/:id/submit', requireAuth, requireRole('super_admin', 'hod', 'faculty'), async (req: AuthRequest, res) => {
    try {
      const sessionId = Number(req.params['id']);
      if (!Number.isInteger(sessionId) || sessionId <= 0) {
        res.status(400).json({ error: 'Invalid session ID.' });
        return;
      }

      const [session] = await db
        .select({
          id: attendanceSessions.id,
          status: attendanceSessions.status,
          semester: attendanceSessions.semester,
          section: attendanceSessions.section,
          sessionDate: attendanceSessions.sessionDate,
          sessionType: attendanceSessions.sessionType,
          subjectCode: subjects.code,
          subjectName: subjects.name,
        })
        .from(attendanceSessions)
        .innerJoin(subjects, eq(attendanceSessions.subjectId, subjects.id))
        .where(eq(attendanceSessions.id, sessionId))
        .limit(1);

      if (!session) {
        res.status(404).json({ error: 'Attendance session not found.' });
        return;
      }
      if (session.status === 'locked') {
        res.status(409).json({ error: 'Session is already submitted and locked.' });
        return;
      }

      const records = Array.isArray(req.body?.records) ? req.body.records : [];
      for (const rec of records) {
        if (!Number.isInteger(Number(rec.studentId)) || !VALID_ATTENDANCE.has(String(rec.status))) {
          res.status(400).json({ error: 'Invalid attendance payload.' });
          return;
        }
      }

      const now = new Date();
      await db.transaction(async (tx) => {
        for (const rec of records) {
          await tx
            .insert(attendanceRecords)
            .values({
              sessionId,
              studentId: Number(rec.studentId),
              status: String(rec.status),
              updatedByUserId: req.dbUser!.id,
              updatedAt: now,
            })
            .onConflictDoUpdate({
              target: [attendanceRecords.sessionId, attendanceRecords.studentId],
              set: {
                status: String(rec.status),
                updatedByUserId: req.dbUser!.id,
                updatedAt: now,
              },
            });
        }

        await tx
          .update(attendanceSessions)
          .set({
            status: 'locked',
            lockedAt: now,
            lockedByUserId: req.dbUser!.id,
            lastSavedAt: now,
          })
          .where(eq(attendanceSessions.id, sessionId));

        // Update matching timetable slot status
        await tx
          .update(timetableSlots)
          .set({ status: 'Submitted' })
          .where(
            and(
              eq(timetableSlots.subjectCode, session.subjectCode),
              eq(timetableSlots.dayOfWeek, 'Sunday'),
            ),
          );

        const presentCount = records.filter(
          (r: { status: string }) => r.status === 'Present' || r.status === 'On Duty',
        ).length;

        await tx.insert(notifications).values({
          title: `${session.sessionType === 'afternoon' ? 'Afternoon' : 'Morning'} Attendance Locked`,
          body: `${session.subjectCode} (${presentCount}/${records.length} present) submitted & locked by ${req.dbUser!.fullName}`,
          type: 'success',
          audience: 'all',
          createdByUserId: req.dbUser!.id,
        });
      });

      await writeAuditLog(
        req,
        'ATTENDANCE_LOCKED',
        'attendance_session',
        sessionId,
        `Locked ${session.subjectCode} Sem ${session.semester}${session.section} (${session.sessionType})`,
      );
      res.json({ locked: true, lockedAt: now.toISOString() });
    } catch (error) {
      console.error('Failed to lock attendance session:', error);
      res.status(500).json({ error: 'Failed to submit attendance.' });
    }
  });

  // Attendance correction requests
  app.post('/api/attendance/corrections', requireAuth, requireRole('super_admin', 'hod', 'faculty'), async (req: AuthRequest, res) => {
    try {
      const { sessionId, departmentCode, subjectCode, sectionLabel, dateLabel, studentRoll, requestedStatus, summary } = req.body ?? {};
      if (!subjectCode || !studentRoll || !requestedStatus || !VALID_ATTENDANCE.has(String(requestedStatus))) {
        res.status(400).json({ error: 'Invalid correction request details.' });
        return;
      }
      const [dept] = await db
        .select()
        .from(departments)
        .where(eq(departments.code, String(departmentCode || 'CSE').trim().toUpperCase()))
        .limit(1);
      if (!dept) {
        res.status(400).json({ error: 'Department not found.' });
        return;
      }
      const requestCode = `COR-${Math.floor(300 + Math.random() * 699)}`;
      const [created] = await db
        .insert(correctionRequests)
        .values({
          requestCode,
          sessionId: sessionId ? Number(sessionId) : null,
          facultyName: req.dbUser!.fullName,
          departmentId: dept.id,
          subjectCode: String(subjectCode).trim().toUpperCase(),
          sectionLabel: String(sectionLabel || 'Sem 5 Sec A').trim(),
          dateLabel: String(dateLabel || '20 Dec Session').trim(),
          studentRoll: String(studentRoll).trim().toUpperCase(),
          requestedStatus: String(requestedStatus),
          summary: String(summary || `${subjectCode} — Mark ${studentRoll} as ${requestedStatus}`).trim(),
          status: 'Pending',
        })
        .returning();

      await writeAuditLog(req, 'CORRECTION_REQUESTED', 'correction_request', created.requestCode, created.summary);
      res.status(201).json({ correction: { ...created, departmentCode: dept.code } });
    } catch (error) {
      console.error('Failed to create correction request:', error);
      res.status(500).json({ error: 'Failed to submit correction request.' });
    }
  });

  app.patch('/api/attendance/corrections/:id', requireAuth, requireRole('super_admin', 'hod'), async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params['id']);
      const status = String(req.body?.status || '');
      if (!['Approved', 'Rejected'].includes(status)) {
        res.status(400).json({ error: 'Invalid status decision.' });
        return;
      }
      const [existing] = await db.select().from(correctionRequests).where(eq(correctionRequests.id, id)).limit(1);
      if (!existing) {
        res.status(404).json({ error: 'Correction request not found.' });
        return;
      }
      await db
        .update(correctionRequests)
        .set({ status, reviewedByUserId: req.dbUser!.id, updatedAt: new Date() })
        .where(eq(correctionRequests.id, id));

      // If approved and linked to a session, apply the student status update
      if (status === 'Approved' && existing.sessionId) {
        const [stu] = await db.select().from(students).where(eq(students.rollNo, existing.studentRoll)).limit(1);
        if (stu) {
          await db
            .insert(attendanceRecords)
            .values({
              sessionId: existing.sessionId,
              studentId: stu.id,
              status: existing.requestedStatus,
              updatedByUserId: req.dbUser!.id,
              updatedAt: new Date(),
            })
            .onConflictDoUpdate({
              target: [attendanceRecords.sessionId, attendanceRecords.studentId],
              set: { status: existing.requestedStatus, updatedByUserId: req.dbUser!.id, updatedAt: new Date() },
            });
        }
      }

      await writeAuditLog(req, `CORRECTION_${status.toUpperCase()}`, 'correction_request', existing.requestCode, `${status} for ${existing.studentRoll}`);
      res.json({ updated: true, status });
    } catch (error) {
      console.error('Failed to review correction request:', error);
      res.status(500).json({ error: 'Failed to update correction request.' });
    }
  });

  // Super Admin / HOD approvals
  app.patch('/api/admin/requests/:id', requireAuth, requireRole('super_admin', 'hod'), async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params['id']);
      const status = String(req.body?.status || '');
      if (!['Approved', 'Rejected', 'HOD Verified'].includes(status)) {
        res.status(400).json({ error: 'Invalid status.' });
        return;
      }
      const [existing] = await db.select().from(adminRequests).where(eq(adminRequests.id, id)).limit(1);
      if (!existing) {
        res.status(404).json({ error: 'Request not found.' });
        return;
      }
      await db
        .update(adminRequests)
        .set({ status, reviewedByUserId: req.dbUser!.id })
        .where(eq(adminRequests.id, id));

      await writeAuditLog(req, 'ADMIN_REQUEST_UPDATED', 'admin_request', existing.requestCode, `Marked ${status}`);
      res.json({ updated: true, status });
    } catch (error) {
      console.error('Failed to update admin request:', error);
      res.status(500).json({ error: 'Failed to update request.' });
    }
  });

  // Announcements & notifications
  app.post('/api/announcements', requireAuth, requireRole('super_admin', 'hod'), async (req: AuthRequest, res) => {
    try {
      const title = String(req.body?.title || '').trim();
      const body = String(req.body?.body || '').trim();
      const audience = String(req.body?.audience || 'all').trim();
      if (!title || !body) {
        res.status(400).json({ error: 'Title and message are required.' });
        return;
      }
      const [created] = await db
        .insert(notifications)
        .values({
          title,
          body: `${body} • by ${req.dbUser!.fullName}`,
          type: 'info',
          audience: ['all', 'super_admin', 'hod', 'faculty', 'student', 'parent'].includes(audience) ? audience : 'all',
          createdByUserId: req.dbUser!.id,
        })
        .returning();

      await writeAuditLog(req, 'ANNOUNCEMENT_PUBLISHED', 'notification', created.id, title);
      res.status(201).json({ notification: { ...created, read: false } });
    } catch (error) {
      console.error('Failed to publish announcement:', error);
      res.status(500).json({ error: 'Failed to publish announcement.' });
    }
  });

  app.post('/api/notifications/:id/read', requireAuth, async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params['id']);
      await db
        .insert(notificationReads)
        .values({ notificationId: id, userId: req.dbUser!.id })
        .onConflictDoNothing();
      res.json({ read: true });
    } catch (error) {
      console.error('Mark read failed:', error);
      res.status(500).json({ error: 'Failed to mark notification read.' });
    }
  });

  app.post('/api/notifications/read-all', requireAuth, async (req: AuthRequest, res) => {
    try {
      const all = await db.select({ id: notifications.id }).from(notifications);
      for (const n of all) {
        await db
          .insert(notificationReads)
          .values({ notificationId: n.id, userId: req.dbUser!.id })
          .onConflictDoNothing();
      }
      res.json({ readAll: true });
    } catch (error) {
      console.error('Mark all read failed:', error);
      res.status(500).json({ error: 'Failed to mark notifications read.' });
    }
  });

  // Parent alerts for low attendance
  app.post('/api/parent-alerts', requireAuth, requireRole('super_admin', 'hod'), async (req: AuthRequest, res) => {
    try {
      const studentId = Number(req.body?.studentId);
      const [stu] = await db.select().from(students).where(eq(students.id, studentId)).limit(1);
      if (!stu) {
        res.status(404).json({ error: 'Student not found.' });
        return;
      }
      const message = `Low-attendance intimation (${stu.attendancePct.toFixed(1)}%) dispatched to ${stu.parentName} (${stu.parentEmail}).`;
      await db.insert(parentAlerts).values({
        studentId: stu.id,
        sentByUserId: req.dbUser!.id,
        message,
      });
      await db.insert(notifications).values({
        title: `Parent Alert Sent — ${stu.fullName} (${stu.rollNo})`,
        body: message,
        type: 'warning',
        audience: 'hod',
        createdByUserId: req.dbUser!.id,
      });
      await writeAuditLog(req, 'PARENT_ALERT_SENT', 'student', stu.rollNo, message);
      res.status(201).json({ sent: true, studentId: stu.id });
    } catch (error) {
      console.error('Failed to send parent alert:', error);
      res.status(500).json({ error: 'Failed to dispatch parent alert.' });
    }
  });

  // Fee ledger payment reconciliation
  app.patch('/api/fees/:id/pay', requireAuth, requireRole('super_admin'), async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params['id']);
      const [existing] = await db.select().from(feeLedger).where(eq(feeLedger.id, id)).limit(1);
      if (!existing) {
        res.status(404).json({ error: 'Fee receipt not found.' });
        return;
      }
      await db
        .update(feeLedger)
        .set({ status: 'Paid', paidAt: new Date() })
        .where(eq(feeLedger.id, id));
      await db
        .update(students)
        .set({ feeStatus: 'Paid' })
        .where(eq(students.id, existing.studentId));
      await writeAuditLog(req, 'FEE_MARKED_PAID', 'fee_ledger', existing.receiptCode, `Reconciled ₹${existing.amount}`);
      res.json({ updated: true });
    } catch (error) {
      console.error('Fee update failed:', error);
      res.status(500).json({ error: 'Failed to update fee record.' });
    }
  });

  // Institution settings (Super Admin only)
  app.patch('/api/settings', requireAuth, requireRole('super_admin'), async (req: AuthRequest, res) => {
    try {
      const existing = await db.select().from(institutionSettings).limit(1);
      const academicYear = String(req.body?.academicYear || existing[0]?.academicYear || 'AY 2026–27').trim();
      const attendanceThreshold = Math.min(95, Math.max(50, Number(req.body?.attendanceThreshold ?? 75)));
      const autoLockMinutes = Math.min(180, Math.max(5, Number(req.body?.autoLockMinutes ?? 30)));
      const parentSmsAlerts = Boolean(req.body?.parentSmsAlerts ?? true);
      const sessionTimeoutMinutes = Math.min(120, Math.max(10, Number(req.body?.sessionTimeoutMinutes ?? 30)));

      if (existing.length > 0) {
        await db
          .update(institutionSettings)
          .set({ academicYear, attendanceThreshold, autoLockMinutes, parentSmsAlerts, sessionTimeoutMinutes, updatedAt: new Date() })
          .where(eq(institutionSettings.id, existing[0].id));
      } else {
        await db.insert(institutionSettings).values({ academicYear, attendanceThreshold, autoLockMinutes, parentSmsAlerts, sessionTimeoutMinutes });
      }
      await writeAuditLog(req, 'SETTINGS_UPDATED', 'institution_settings', 'global', `Threshold=${attendanceThreshold}%, AY=${academicYear}`);
      res.json({ updated: true });
    } catch (error) {
      console.error('Settings update failed:', error);
      res.status(500).json({ error: 'Failed to update settings.' });
    }
  });

  // User role management (STRICTLY Super Admin only — users can never assign their own role)
  app.get('/api/admin/users', requireAuth, requireRole('super_admin'), async (_req, res) => {
    try {
      const rows = await db
        .select({
          id: users.id,
          email: users.email,
          fullName: users.fullName,
          role: users.role,
          isActive: users.isActive,
          designation: users.designation,
          departmentCode: departments.code,
          createdAt: users.createdAt,
        })
        .from(users)
        .leftJoin(departments, eq(users.departmentId, departments.id))
        .orderBy(users.id);
      res.json({ users: rows });
    } catch (error) {
      console.error('Failed to list users:', error);
      res.status(500).json({ error: 'Failed to list users.' });
    }
  });

  app.patch('/api/admin/users/:id/role', requireAuth, requireRole('super_admin'), async (req: AuthRequest, res) => {
    try {
      const targetUserId = Number(req.params['id']);
      const nextRole = normalizeRole(String(req.body?.role || ''));
      const [target] = await db.select().from(users).where(eq(users.id, targetUserId)).limit(1);
      if (!target) {
        res.status(404).json({ error: 'User not found.' });
        return;
      }
      await db.update(users).set({ role: nextRole as UserRole, updatedAt: new Date() }).where(eq(users.id, targetUserId));
      await writeAuditLog(req, 'USER_ROLE_CHANGED', 'user', target.email, `Changed role from ${target.role} to ${nextRole}`);
      res.json({ updated: true, role: nextRole });
    } catch (error) {
      console.error('Failed to update role:', error);
      res.status(500).json({ error: 'Failed to update user role.' });
    }
  });

  // Audit logs
  app.get('/api/audit-logs', requireAuth, requireRole('super_admin', 'hod'), async (_req, res) => {
    try {
      const rows = await db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(50);
      res.json({ logs: rows });
    } catch (error) {
      console.error('Failed to load audit logs:', error);
      res.status(500).json({ error: 'Failed to load audit logs.' });
    }
  });

  // Real database-backed CSV export (formula-injection safe)
  app.get('/api/reports/attendance.csv', requireAuth, requireRole('super_admin', 'hod', 'faculty'), async (req: AuthRequest, res) => {
    try {
      const deptFilter = String(req.query['department'] || 'ALL').toUpperCase();
      const rows = await db
        .select({
          rollNo: students.rollNo,
          fullName: students.fullName,
          department: departments.code,
          semester: students.semester,
          section: students.section,
          attendancePct: students.attendancePct,
          feeStatus: students.feeStatus,
          parentName: students.parentName,
          parentEmail: students.parentEmail,
        })
        .from(students)
        .innerJoin(departments, eq(students.departmentId, departments.id))
        .where(deptFilter !== 'ALL' ? eq(departments.code, deptFilter) : undefined)
        .orderBy(departments.code, students.rollNo);

      const header = ['Roll No', 'Student Name', 'Department', 'Semester', 'Section', 'Attendance %', 'Fee Status', 'Parent Name', 'Parent Email'].join(',');
      const lines = rows.map((r) =>
        [
          csvCell(r.rollNo),
          csvCell(r.fullName),
          csvCell(r.department),
          csvCell(r.semester),
          csvCell(r.section),
          csvCell(r.attendancePct.toFixed(1)),
          csvCell(r.feeStatus),
          csvCell(r.parentName),
          csvCell(r.parentEmail),
        ].join(','),
      );
      await writeAuditLog(req, 'REPORT_EXPORTED', 'attendance_report', deptFilter, `Exported ${rows.length} rows as CSV`);

      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="sxiet-attendance-${deptFilter.toLowerCase()}.csv"`);
      res.send([header, ...lines].join('\n'));
    } catch (error) {
      console.error('Failed to export report:', error);
      res.status(500).json({ error: 'Failed to generate CSV report.' });
    }
  });

  // Mount Vite dev server or production static assets
  if (!IS_PROD) {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        watch: process.env['DISABLE_HMR'] === 'true' ? null : {},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`College ERP server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
