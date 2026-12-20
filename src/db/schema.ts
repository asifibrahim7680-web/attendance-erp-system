import {
  boolean,
  integer,
  pgTable,
  real,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const departments = pgTable('departments', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  name: text('name').notNull(),
  shortName: text('short_name').notNull(),
  hodName: text('hod_name').notNull(),
  totalStudentsTarget: integer('total_students_target').notNull().default(0),
  totalFacultyTarget: integer('total_faculty_target').notNull().default(0),
  sections: integer('sections').notNull().default(8),
  attendancePct: real('attendance_pct').notNull().default(88.0),
  targetPct: real('target_pct').notNull().default(85.0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(), // Firebase Auth UID
  email: text('email').notNull().unique(),
  fullName: text('full_name').notNull(),
  initials: text('initials').notNull(),
  role: text('role').notNull().default('student'), // super_admin | hod | faculty | student | parent
  departmentId: integer('department_id').references(() => departments.id),
  facultyCode: text('faculty_code'),
  rollNo: text('roll_no'),
  designation: text('designation'),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const subjects = pgTable('subjects', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  name: text('name').notNull(),
  departmentId: integer('department_id').references(() => departments.id).notNull(),
  semester: integer('semester').notNull(),
  credits: integer('credits').notNull().default(4),
  facultyName: text('faculty_name').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const facultyAssignments = pgTable(
  'faculty_assignments',
  {
    id: serial('id').primaryKey(),
    facultyUserId: integer('faculty_user_id').references(() => users.id).notNull(),
    subjectId: integer('subject_id').references(() => subjects.id).notNull(),
    departmentId: integer('department_id').references(() => departments.id).notNull(),
    semester: integer('semester').notNull(),
    section: text('section').notNull(),
    academicYear: text('academic_year').notNull().default('AY 2026–27'),
    room: text('room').notNull().default('LH-301'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('faculty_assignment_unique_idx').on(
      table.subjectId,
      table.semester,
      table.section,
      table.academicYear,
    ),
  ],
);

export const students = pgTable('students', {
  id: serial('id').primaryKey(),
  rollNo: text('roll_no').notNull().unique(),
  fullName: text('full_name').notNull(),
  departmentId: integer('department_id').references(() => departments.id).notNull(),
  semester: integer('semester').notNull(),
  section: text('section').notNull(),
  email: text('email').notNull(),
  phone: text('phone').notNull(),
  parentName: text('parent_name').notNull(),
  parentEmail: text('parent_email').notNull(),
  attendancePct: real('attendance_pct').notNull().default(90.0),
  feeStatus: text('fee_status').notNull().default('Paid'), // Paid | Pending | Overdue
  userId: integer('user_id').references(() => users.id),
  parentUserId: integer('parent_user_id').references(() => users.id),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const facultyDirectory = pgTable('faculty_directory', {
  id: serial('id').primaryKey(),
  facultyCode: text('faculty_code').notNull().unique(),
  fullName: text('full_name').notNull(),
  departmentId: integer('department_id').references(() => departments.id).notNull(),
  designation: text('designation').notNull(),
  email: text('email').notNull().unique(),
  subjectsCsv: text('subjects_csv').notNull(),
  status: text('status').notNull().default('On Duty'), // On Duty | On Leave
  classesCount: integer('classes_count').notNull().default(2),
  userId: integer('user_id').references(() => users.id),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const attendanceSessions = pgTable(
  'attendance_sessions',
  {
    id: serial('id').primaryKey(),
    departmentId: integer('department_id').references(() => departments.id).notNull(),
    subjectId: integer('subject_id').references(() => subjects.id).notNull(),
    facultyUserId: integer('faculty_user_id').references(() => users.id),
    facultyName: text('faculty_name').notNull(),
    semester: integer('semester').notNull(),
    section: text('section').notNull(),
    sessionDate: text('session_date').notNull(), // YYYY-MM-DD
    sessionType: text('session_type').notNull(), // morning | afternoon
    status: text('status').notNull().default('draft'), // draft | locked
    lockedAt: timestamp('locked_at'),
    lockedByUserId: integer('locked_by_user_id').references(() => users.id),
    lastSavedAt: timestamp('last_saved_at').defaultNow().notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('attendance_session_unique_idx').on(
      table.subjectId,
      table.semester,
      table.section,
      table.sessionDate,
      table.sessionType,
    ),
  ],
);

export const attendanceRecords = pgTable(
  'attendance_records',
  {
    id: serial('id').primaryKey(),
    sessionId: integer('session_id')
      .references(() => attendanceSessions.id, { onDelete: 'cascade' })
      .notNull(),
    studentId: integer('student_id')
      .references(() => students.id, { onDelete: 'cascade' })
      .notNull(),
    status: text('status').notNull().default('Present'), // Present | Absent | Late | On Duty
    remarks: text('remarks'),
    updatedByUserId: integer('updated_by_user_id').references(() => users.id),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('attendance_record_unique_idx').on(table.sessionId, table.studentId),
  ],
);

export const correctionRequests = pgTable('correction_requests', {
  id: serial('id').primaryKey(),
  requestCode: text('request_code').notNull().unique(),
  sessionId: integer('session_id').references(() => attendanceSessions.id),
  facultyName: text('faculty_name').notNull(),
  departmentId: integer('department_id').references(() => departments.id).notNull(),
  subjectCode: text('subject_code').notNull(),
  sectionLabel: text('section_label').notNull(),
  dateLabel: text('date_label').notNull(),
  studentRoll: text('student_roll').notNull(),
  requestedStatus: text('requested_status').notNull(),
  summary: text('summary').notNull(),
  status: text('status').notNull().default('Pending'), // Pending | Approved | Rejected | Submitted
  reviewedByUserId: integer('reviewed_by_user_id').references(() => users.id),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const adminRequests = pgTable('admin_requests', {
  id: serial('id').primaryKey(),
  requestCode: text('request_code').notNull().unique(),
  requestedBy: text('requested_by').notNull(),
  category: text('category').notNull(),
  details: text('details').notNull(),
  dateLabel: text('date_label').notNull(),
  status: text('status').notNull().default('Pending'), // Pending | HOD Verified | Approved | Rejected
  reviewedByUserId: integer('reviewed_by_user_id').references(() => users.id),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const timetableSlots = pgTable('timetable_slots', {
  id: serial('id').primaryKey(),
  dayOfWeek: text('day_of_week').notNull(),
  timeSlot: text('time_slot').notNull(),
  subjectCode: text('subject_code').notNull(),
  subjectName: text('subject_name').notNull(),
  departmentId: integer('department_id').references(() => departments.id).notNull(),
  semester: text('semester').notNull(),
  section: text('section').notNull(),
  room: text('room').notNull(),
  sessionType: text('session_type').notNull(), // Morning | Afternoon
  facultyName: text('faculty_name').notNull(),
  status: text('status').notNull().default('Upcoming'), // Submitted | Pending | Upcoming
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const exams = pgTable('exams', {
  id: serial('id').primaryKey(),
  subjectCode: text('subject_code').notNull(),
  subjectName: text('subject_name').notNull(),
  departmentId: integer('department_id').references(() => departments.id).notNull(),
  semester: text('semester').notNull(),
  examDate: text('exam_date').notNull(),
  examTime: text('exam_time').notNull(),
  hall: text('hall').notNull(),
  status: text('status').notNull().default('Scheduled'), // Scheduled | Completed | Marks Pending
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const feeLedger = pgTable('fee_ledger', {
  id: serial('id').primaryKey(),
  receiptCode: text('receipt_code').notNull().unique(),
  studentId: integer('student_id').references(() => students.id, { onDelete: 'cascade' }).notNull(),
  term: text('term').notNull(),
  amount: integer('amount').notNull(),
  dueDate: text('due_date').notNull(),
  status: text('status').notNull().default('Pending'), // Paid | Pending | Overdue
  paidAt: timestamp('paid_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const notifications = pgTable('notifications', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  body: text('body').notNull(),
  type: text('type').notNull().default('info'), // info | warning | success
  audience: text('audience').notNull().default('all'),
  createdByUserId: integer('created_by_user_id').references(() => users.id),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const notificationReads = pgTable(
  'notification_reads',
  {
    id: serial('id').primaryKey(),
    notificationId: integer('notification_id')
      .references(() => notifications.id, { onDelete: 'cascade' })
      .notNull(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    readAt: timestamp('read_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('notification_read_unique_idx').on(table.notificationId, table.userId),
  ],
);

export const parentAlerts = pgTable('parent_alerts', {
  id: serial('id').primaryKey(),
  studentId: integer('student_id').references(() => students.id, { onDelete: 'cascade' }).notNull(),
  sentByUserId: integer('sent_by_user_id').references(() => users.id),
  message: text('message').notNull(),
  sentAt: timestamp('sent_at').defaultNow().notNull(),
});

export const auditLogs = pgTable('audit_logs', {
  id: serial('id').primaryKey(),
  actorUserId: integer('actor_user_id').references(() => users.id),
  actorEmail: text('actor_email').notNull(),
  actorRole: text('actor_role').notNull(),
  action: text('action').notNull(),
  entityType: text('entity_type').notNull(),
  entityId: text('entity_id').notNull(),
  details: text('details').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const institutionSettings = pgTable('institution_settings', {
  id: serial('id').primaryKey(),
  academicYear: text('academic_year').notNull().default('AY 2026–27'),
  attendanceThreshold: integer('attendance_threshold').notNull().default(75),
  autoLockMinutes: integer('auto_lock_minutes').notNull().default(30),
  parentSmsAlerts: boolean('parent_sms_alerts').notNull().default(true),
  sessionTimeoutMinutes: integer('session_timeout_minutes').notNull().default(30),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});
