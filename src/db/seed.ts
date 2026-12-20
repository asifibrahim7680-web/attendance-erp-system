import { eq } from 'drizzle-orm';
import { db } from './index.ts';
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
  notifications,
  students,
  subjects,
  timetableSlots,
} from './schema.ts';

let seedPromise: Promise<void> | null = null;

export async function ensureDatabaseSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = runSeed().catch((err) => {
      seedPromise = null;
      console.error('Database seed check failed:', err);
    });
  }
  return seedPromise;
}

async function runSeed(): Promise<void> {
  const existingDepts = await db.select({ id: departments.id }).from(departments).limit(1);
  if (existingDepts.length > 0) {
    return;
  }

  // 1. Departments (matching Super_Admin_Dashboard.html exactly)
  const deptSeed = [
    { code: 'CSE', name: 'Computer Science & Engg. (CSE)', shortName: 'Computer Science & Engg.', hodName: 'Dr. Arun Kumar', totalStudentsTarget: 720, totalFacultyTarget: 42, sections: 12, attendancePct: 92.4, targetPct: 85.0 },
    { code: 'IT', name: 'Information Technology (IT)', shortName: 'Information Technology', hodName: 'Dr. Meenakshi Rao', totalStudentsTarget: 610, totalFacultyTarget: 38, sections: 10, attendancePct: 90.8, targetPct: 85.0 },
    { code: 'ECE', name: 'Electronics & Comm. (ECE)', shortName: 'Electronics & Comm.', hodName: 'Dr. K. Subramanian', totalStudentsTarget: 640, totalFacultyTarget: 40, sections: 10, attendancePct: 89.1, targetPct: 85.0 },
    { code: 'EEE', name: 'Electrical & Electronics (EEE)', shortName: 'Electrical & Electronics', hodName: 'Dr. S. Venkatesh', totalStudentsTarget: 520, totalFacultyTarget: 32, sections: 8, attendancePct: 87.5, targetPct: 85.0 },
    { code: 'CE', name: 'Civil Engineering (CE)', shortName: 'Civil Engineering', hodName: 'Dr. P. Narayanan', totalStudentsTarget: 460, totalFacultyTarget: 28, sections: 8, attendancePct: 85.6, targetPct: 85.0 },
    { code: 'ME', name: 'Mechanical Engineering (ME)', shortName: 'Mechanical Engineering', hodName: 'Prof. S. Kulkarni', totalStudentsTarget: 530, totalFacultyTarget: 34, sections: 8, attendancePct: 83.9, targetPct: 85.0 },
  ];

  await db.insert(departments).values(deptSeed).onConflictDoNothing();
  const allDepts = await db.select().from(departments);
  const deptIdByCode = new Map(allDepts.map((d) => [d.code, d.id]));
  const cseId = deptIdByCode.get('CSE')!;
  const itId = deptIdByCode.get('IT')!;
  const eceId = deptIdByCode.get('ECE')!;
  const meId = deptIdByCode.get('ME')!;

  // 2. Settings
  await db.insert(institutionSettings).values({
    academicYear: 'AY 2026–27',
    attendanceThreshold: 75,
    autoLockMinutes: 30,
    parentSmsAlerts: true,
    sessionTimeoutMinutes: 30,
  });

  // 3. Subjects
  await db
    .insert(subjects)
    .values([
      { code: 'CS501', name: 'Database Management Systems', departmentId: cseId, semester: 5, credits: 4, facultyName: 'Dr. Priya Nair' },
      { code: 'CS504', name: 'Operating Systems', departmentId: cseId, semester: 5, credits: 4, facultyName: 'Dr. Priya Nair' },
      { code: 'CS301', name: 'Data Structures & Algorithms', departmentId: cseId, semester: 3, credits: 4, facultyName: 'Dr. Priya Nair' },
      { code: 'CS508L', name: 'DBMS Laboratory', departmentId: cseId, semester: 5, credits: 2, facultyName: 'Dr. Priya Nair' },
      { code: 'CS304', name: 'Computer Organization', departmentId: cseId, semester: 3, credits: 3, facultyName: 'Prof. M. Srinivasan' },
      { code: 'IT501', name: 'Computer Networks', departmentId: itId, semester: 5, credits: 4, facultyName: 'Dr. Meenakshi Rao' },
      { code: 'EC501', name: 'Digital Signal Processing', departmentId: eceId, semester: 5, credits: 4, facultyName: 'Dr. K. Subramanian' },
      { code: 'ME302', name: 'Thermodynamics', departmentId: meId, semester: 3, credits: 4, facultyName: 'Prof. S. Kulkarni' },
    ])
    .onConflictDoNothing();

  const allSubjects = await db.select().from(subjects);
  const subIdByCode = new Map(allSubjects.map((s) => [s.code, s.id]));

  // 4. Students (exact roster from Stitch HTML exports)
  await db
    .insert(students)
    .values([
      { rollNo: '24CS101', fullName: 'Aarav Sharma', departmentId: cseId, semester: 5, section: 'A', email: '24cs101@sxiet.edu', phone: '+91 98401 12301', parentName: 'Ramesh Sharma', parentEmail: 'ramesh.sharma@parent.sxiet.edu', attendancePct: 94.2, feeStatus: 'Paid' },
      { rollNo: '24CS102', fullName: 'Ananya Iyer', departmentId: cseId, semester: 5, section: 'A', email: '24cs102@sxiet.edu', phone: '+91 98401 12302', parentName: 'Sundar Iyer', parentEmail: 'sundar.iyer@parent.sxiet.edu', attendancePct: 96.8, feeStatus: 'Paid' },
      { rollNo: '24CS103', fullName: 'Karthik Reddy', departmentId: cseId, semester: 5, section: 'A', email: '24cs103@sxiet.edu', phone: '+91 98401 12303', parentName: 'Prakash Reddy', parentEmail: 'prakash.reddy@parent.sxiet.edu', attendancePct: 91.5, feeStatus: 'Paid' },
      { rollNo: '24CS104', fullName: 'Divya Menon', departmentId: cseId, semester: 5, section: 'A', email: '24cs104@sxiet.edu', phone: '+91 98401 12304', parentName: 'Harish Menon', parentEmail: 'harish.menon@parent.sxiet.edu', attendancePct: 86.4, feeStatus: 'Pending' },
      { rollNo: '24CS105', fullName: 'Siddharth Verma', departmentId: cseId, semester: 5, section: 'A', email: '24cs105@sxiet.edu', phone: '+91 98401 12305', parentName: 'Rajesh Verma', parentEmail: 'rajesh.verma@parent.sxiet.edu', attendancePct: 89.7, feeStatus: 'Paid' },
      { rollNo: '24CS106', fullName: 'Neha Kulkarni', departmentId: cseId, semester: 5, section: 'A', email: '24cs106@sxiet.edu', phone: '+91 98401 12306', parentName: 'Anil Kulkarni', parentEmail: 'anil.kulkarni@parent.sxiet.edu', attendancePct: 88.1, feeStatus: 'Paid' },
      { rollNo: '24CS107', fullName: 'Rohan Deshmukh', departmentId: cseId, semester: 5, section: 'A', email: '24cs107@sxiet.edu', phone: '+91 98401 12307', parentName: 'Vikas Deshmukh', parentEmail: 'vikas.deshmukh@parent.sxiet.edu', attendancePct: 90.0, feeStatus: 'Paid' },
      { rollNo: '24CS108', fullName: 'Pooja Nair', departmentId: cseId, semester: 5, section: 'A', email: '24cs108@sxiet.edu', phone: '+91 98401 12308', parentName: 'Mohan Nair', parentEmail: 'mohan.nair@parent.sxiet.edu', attendancePct: 93.4, feeStatus: 'Paid' },
      { rollNo: '24CS109', fullName: 'Aditya Joshi', departmentId: cseId, semester: 5, section: 'A', email: '24cs109@sxiet.edu', phone: '+91 98401 12309', parentName: 'Suresh Joshi', parentEmail: 'suresh.joshi@parent.sxiet.edu', attendancePct: 92.6, feeStatus: 'Paid' },
      { rollNo: '24CS110', fullName: 'Meera Krishnan', departmentId: cseId, semester: 5, section: 'A', email: '24cs110@sxiet.edu', phone: '+91 98401 12310', parentName: 'R. Krishnan', parentEmail: 'r.krishnan@parent.sxiet.edu', attendancePct: 95.1, feeStatus: 'Paid' },
      { rollNo: '24CS118', fullName: 'Rohan Deshmukh', departmentId: cseId, semester: 5, section: 'A', email: '24cs118@sxiet.edu', phone: '+91 98401 12318', parentName: 'Nitin Deshmukh', parentEmail: 'nitin.deshmukh@parent.sxiet.edu', attendancePct: 64.2, feeStatus: 'Overdue' },
      { rollNo: '24CS204', fullName: 'Sneha Patel', departmentId: cseId, semester: 5, section: 'B', email: '24cs204@sxiet.edu', phone: '+91 98401 12324', parentName: 'Mahesh Patel', parentEmail: 'mahesh.patel@parent.sxiet.edu', attendancePct: 71.8, feeStatus: 'Pending' },
      { rollNo: '25CS042', fullName: 'Vikram Aditya', departmentId: cseId, semester: 3, section: 'A', email: '25cs042@sxiet.edu', phone: '+91 98401 12342', parentName: 'K. Aditya', parentEmail: 'k.aditya@parent.sxiet.edu', attendancePct: 68.5, feeStatus: 'Paid' },
      { rollNo: '24IT112', fullName: 'Ishita Bose', departmentId: itId, semester: 5, section: 'A', email: '24it112@sxiet.edu', phone: '+91 98401 22312', parentName: 'Debashish Bose', parentEmail: 'd.bose@parent.sxiet.edu', attendancePct: 91.2, feeStatus: 'Paid' },
      { rollNo: '24EC214', fullName: 'Meera Krishnan', departmentId: eceId, semester: 5, section: 'B', email: '24ec214@sxiet.edu', phone: '+91 98401 32314', parentName: 'S. Krishnan', parentEmail: 's.krishnan@parent.sxiet.edu', attendancePct: 87.9, feeStatus: 'Paid' },
      { rollNo: '24ME109', fullName: 'Arjun Malhotra', departmentId: meId, semester: 5, section: 'A', email: '24me109@sxiet.edu', phone: '+91 98401 42309', parentName: 'Sanjay Malhotra', parentEmail: 's.malhotra@parent.sxiet.edu', attendancePct: 72.4, feeStatus: 'Pending' },
    ])
    .onConflictDoNothing();

  const allStudents = await db.select().from(students);
  const stuIdByRoll = new Map(allStudents.map((s) => [s.rollNo, s.id]));

  // 5. Faculty Directory
  await db
    .insert(facultyDirectory)
    .values([
      { facultyCode: 'FAC-CSE-001', fullName: 'Dr. Arun Kumar', departmentId: cseId, designation: 'Professor & HOD', email: 'hod.cse@sxiet.edu', subjectsCsv: 'CS701,CS704', status: 'On Duty', classesCount: 2 },
      { facultyCode: 'FAC-CSE-019', fullName: 'Dr. Priya Nair', departmentId: cseId, designation: 'Associate Professor', email: 'priya.nair@sxiet.edu', subjectsCsv: 'CS501,CS504,CS301,CS508L', status: 'On Duty', classesCount: 4 },
      { facultyCode: 'FAC-CSE-024', fullName: 'Prof. M. Srinivasan', departmentId: cseId, designation: 'Assistant Professor', email: 'm.srinivasan@sxiet.edu', subjectsCsv: 'CS304,CS305L', status: 'On Duty', classesCount: 3 },
      { facultyCode: 'FAC-CSE-031', fullName: 'Dr. Kavitha Sundaram', departmentId: cseId, designation: 'Associate Professor', email: 'kavitha.s@sxiet.edu', subjectsCsv: 'CS502,CS503', status: 'On Leave', classesCount: 2 },
      { facultyCode: 'FAC-IT-007', fullName: 'Dr. Meenakshi Rao', departmentId: itId, designation: 'Professor & HOD', email: 'hod.it@sxiet.edu', subjectsCsv: 'IT501,IT702', status: 'On Duty', classesCount: 2 },
      { facultyCode: 'FAC-ECE-012', fullName: 'Dr. K. Subramanian', departmentId: eceId, designation: 'Professor & HOD', email: 'hod.ece@sxiet.edu', subjectsCsv: 'EC501,EC504', status: 'On Duty', classesCount: 2 },
      { facultyCode: 'FAC-ME-005', fullName: 'Prof. S. Kulkarni', departmentId: meId, designation: 'Professor & HOD', email: 'hod.me@sxiet.edu', subjectsCsv: 'ME302,ME501', status: 'On Duty', classesCount: 3 },
    ])
    .onConflictDoNothing();

  // 6. Seed Attendance Sessions (Morning Locked + Afternoon Active)
  const cs501Id = subIdByCode.get('CS501')!;
  const cs504Id = subIdByCode.get('CS504')!;

  const [afternoonSession] = await db
    .insert(attendanceSessions)
    .values({
      departmentId: cseId,
      subjectId: cs501Id,
      facultyName: 'Dr. Priya Nair',
      semester: 5,
      section: 'A',
      sessionDate: '2026-12-20',
      sessionType: 'afternoon',
      status: 'draft',
    })
    .onConflictDoNothing()
    .returning();

  const [morningSession] = await db
    .insert(attendanceSessions)
    .values({
      departmentId: cseId,
      subjectId: cs504Id,
      facultyName: 'Dr. Priya Nair',
      semester: 5,
      section: 'B',
      sessionDate: '2026-12-20',
      sessionType: 'morning',
      status: 'locked',
      lockedAt: new Date(),
    })
    .onConflictDoNothing()
    .returning();

  const defaultStatuses: Array<[string, string]> = [
    ['24CS101', 'Present'],
    ['24CS102', 'Present'],
    ['24CS103', 'Present'],
    ['24CS104', 'Absent'],
    ['24CS105', 'Present'],
    ['24CS106', 'Late'],
    ['24CS107', 'Present'],
    ['24CS108', 'On Duty'],
    ['24CS109', 'Present'],
    ['24CS110', 'Present'],
  ];

  if (afternoonSession) {
    for (const [roll, status] of defaultStatuses) {
      const sid = stuIdByRoll.get(roll);
      if (sid) {
        await db
          .insert(attendanceRecords)
          .values({ sessionId: afternoonSession.id, studentId: sid, status })
          .onConflictDoNothing();
      }
    }
  }

  if (morningSession) {
    for (const [roll, status] of defaultStatuses) {
      const sid = stuIdByRoll.get(roll);
      if (sid) {
        await db
          .insert(attendanceRecords)
          .values({
            sessionId: morningSession.id,
            studentId: sid,
            status: roll === '24CS104' ? 'Present' : status === 'Late' ? 'Present' : status,
          })
          .onConflictDoNothing();
      }
    }
  }

  // 7. Correction Requests
  await db
    .insert(correctionRequests)
    .values([
      {
        requestCode: 'COR-201',
        facultyName: 'Dr. Priya Nair',
        departmentId: cseId,
        subjectCode: 'CS501',
        sectionLabel: 'Sem 5 Sec A',
        dateLabel: '19 Dec Morning',
        studentRoll: '24CS109',
        requestedStatus: 'On Duty',
        summary: 'CS501 • Sem 5 Sec A • 19 Dec Morning — Mark 24CS109 On-Duty',
        status: 'Pending',
      },
      {
        requestCode: 'COR-202',
        facultyName: 'Prof. M. Srinivasan',
        departmentId: cseId,
        subjectCode: 'CS304',
        sectionLabel: 'Sem 3 Sec B',
        dateLabel: '20 Dec Morning',
        studentRoll: '25CS042',
        requestedStatus: 'Present',
        summary: 'CS304 • Sem 3 Sec B • Morning attendance locked at 09:42 AM',
        status: 'Submitted',
      },
    ])
    .onConflictDoNothing();

  // 8. Admin Requests
  await db
    .insert(adminRequests)
    .values([
      {
        requestCode: 'REQ-8841',
        requestedBy: 'Dr. Priya Nair (CSE)',
        category: 'Attendance Unlock',
        details: 'Request to unlock CS501 Sem 5 Sec A morning session (19 Dec) to mark 24CS109 as On-Duty for Hackathon participation.',
        dateLabel: '20 Dec 2026',
        status: 'Pending',
      },
      {
        requestCode: 'REQ-8839',
        requestedBy: 'Prof. S. Kulkarni (ME)',
        category: 'Timetable Swap',
        details: 'Swap ME302 Thermodynamics lecture from Tue 10:00 AM to Thu 02:00 PM due to industrial lab inspection.',
        dateLabel: '20 Dec 2026',
        status: 'Pending',
      },
      {
        requestCode: 'REQ-8834',
        requestedBy: '24EC214 — Meera Krishnan',
        category: 'On-Duty Symposium',
        details: 'Two-day national robotics symposium OD certificate verified by ECE HOD for 18–19 Dec 2026.',
        dateLabel: '19 Dec 2026',
        status: 'HOD Verified',
      },
      {
        requestCode: 'REQ-8829',
        requestedBy: 'Dr. Meenakshi Rao (IT)',
        category: 'Lab Equipment Purchase',
        details: 'Replacement of 12 managed switches for Cloud & Systems Lab 2 (within department cap).',
        dateLabel: '18 Dec 2026',
        status: 'Pending',
      },
    ])
    .onConflictDoNothing();

  // 9. Timetable
  await db.insert(timetableSlots).values([
    { dayOfWeek: 'Sunday', timeSlot: '09:00 – 09:50', subjectCode: 'CS301', subjectName: 'Data Structures & Algorithms', departmentId: cseId, semester: 'Sem 3', section: 'Sec A', room: 'LH-204', sessionType: 'Morning', facultyName: 'Dr. Priya Nair', status: 'Submitted' },
    { dayOfWeek: 'Sunday', timeSlot: '11:00 – 11:50', subjectCode: 'CS504', subjectName: 'Operating Systems', departmentId: cseId, semester: 'Sem 5', section: 'Sec B', room: 'LH-302', sessionType: 'Morning', facultyName: 'Dr. Priya Nair', status: 'Submitted' },
    { dayOfWeek: 'Sunday', timeSlot: '14:00 – 14:50', subjectCode: 'CS501', subjectName: 'Database Management Systems', departmentId: cseId, semester: 'Sem 5', section: 'Sec A', room: 'LH-301', sessionType: 'Afternoon', facultyName: 'Dr. Priya Nair', status: 'Pending' },
    { dayOfWeek: 'Monday', timeSlot: '09:00 – 09:50', subjectCode: 'CS501', subjectName: 'Database Management Systems', departmentId: cseId, semester: 'Sem 5', section: 'Sec A', room: 'LH-301', sessionType: 'Morning', facultyName: 'Dr. Priya Nair', status: 'Upcoming' },
    { dayOfWeek: 'Monday', timeSlot: '13:30 – 15:10', subjectCode: 'CS508L', subjectName: 'DBMS Lab', departmentId: cseId, semester: 'Sem 5', section: 'Sec A', room: 'LAB-DB-2', sessionType: 'Afternoon', facultyName: 'Dr. Priya Nair', status: 'Upcoming' },
    { dayOfWeek: 'Tuesday', timeSlot: '10:00 – 10:50', subjectCode: 'CS301', subjectName: 'Data Structures & Algorithms', departmentId: cseId, semester: 'Sem 3', section: 'Sec A', room: 'LH-204', sessionType: 'Morning', facultyName: 'Dr. Priya Nair', status: 'Upcoming' },
  ]);

  // 10. Exams
  await db.insert(exams).values([
    { subjectCode: 'CS501', subjectName: 'Database Management Systems', departmentId: cseId, semester: 'Sem 5', examDate: '08 Jan 2027', examTime: '09:30 AM – 12:30 PM', hall: 'Auditorium Block A', status: 'Scheduled' },
    { subjectCode: 'CS504', subjectName: 'Operating Systems', departmentId: cseId, semester: 'Sem 5', examDate: '11 Jan 2027', examTime: '09:30 AM – 12:30 PM', hall: 'Hall 204', status: 'Scheduled' },
    { subjectCode: 'CS301', subjectName: 'Data Structures & Algorithms', departmentId: cseId, semester: 'Sem 3', examDate: '13 Jan 2027', examTime: '02:00 PM – 05:00 PM', hall: 'Hall 102', status: 'Scheduled' },
    { subjectCode: 'IT501', subjectName: 'Computer Networks', departmentId: itId, semester: 'Sem 5', examDate: '15 Jan 2027', examTime: '09:30 AM – 12:30 PM', hall: 'Block B-301', status: 'Marks Pending' },
    { subjectCode: 'ME302', subjectName: 'Thermodynamics', departmentId: meId, semester: 'Sem 3', examDate: '06 Jan 2027', examTime: '09:30 AM – 12:30 PM', hall: 'Block C-104', status: 'Completed' },
  ]);

  // 11. Fee Ledger
  const feePairs: Array<[string, string, number, string, string]> = [
    ['FEE-9012', '24CS101', 85000, '15 Dec 2026', 'Paid'],
    ['FEE-9013', '24CS104', 85000, '28 Dec 2026', 'Pending'],
    ['FEE-9014', '24CS118', 85000, '05 Dec 2026', 'Overdue'],
    ['FEE-9015', '24CS204', 85000, '28 Dec 2026', 'Pending'],
    ['FEE-9016', '24IT112', 82000, '15 Dec 2026', 'Paid'],
    ['FEE-9017', '24EC214', 80000, '15 Dec 2026', 'Paid'],
    ['FEE-9018', '24ME109', 78000, '28 Dec 2026', 'Pending'],
  ];
  for (const [receiptCode, roll, amount, dueDate, status] of feePairs) {
    const sid = stuIdByRoll.get(roll);
    if (sid) {
      await db
        .insert(feeLedger)
        .values({
          receiptCode,
          studentId: sid,
          term: 'Odd Sem 2026–27',
          amount,
          dueDate,
          status,
          paidAt: status === 'Paid' ? new Date() : null,
        })
        .onConflictDoNothing();
    }
  }

  // 12. Notifications
  await db.insert(notifications).values([
    {
      title: 'Semester Exam Schedule Published',
      body: 'Odd Semester theory dates locked by Controller of Examinations • 18m ago',
      type: 'info',
      audience: 'all',
    },
    {
      title: 'Fee Payment Batch Synced',
      body: '142 tuition receipts reconciled with university ledger • 1h ago',
      type: 'success',
      audience: 'super_admin',
    },
    {
      title: 'Low Attendance Alert Triggered',
      body: '18 students in CSE & 24 in ME fell below 75% threshold • 3h ago',
      type: 'warning',
      audience: 'all',
    },
    {
      title: 'Correction Request Awaiting Sign-off',
      body: 'Dr. Priya Nair requested On-Duty update for 24CS109 (CS501 Sem 5A) • 45m ago',
      type: 'warning',
      audience: 'hod',
    },
  ]);

  // 13. Initial Audit Entry
  await db.insert(auditLogs).values({
    actorEmail: 'system@sxiet.edu',
    actorRole: 'system',
    action: 'DATABASE_INITIALIZED',
    entityType: 'institution',
    entityId: 'SXIET',
    details: 'Initial academic year AY 2026–27 departments, rosters, and sessions seeded.',
  });

  // Quick check to ensure no unused import warning
  await db.select({ id: departments.id }).from(departments).where(eq(departments.code, 'CSE')).limit(1);
}
