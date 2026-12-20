export type Role = 'super_admin' | 'hod' | 'faculty' | 'student' | 'parent';

export type NavSection =
  | 'dashboard'
  | 'students'
  | 'faculty'
  | 'departments'
  | 'attendance'
  | 'academics'
  | 'timetable'
  | 'examination'
  | 'fees'
  | 'reports'
  | 'notifications'
  | 'settings';

export type AttendanceStatus = 'Present' | 'Absent' | 'Late' | 'On Duty';

export interface UserProfile {
  role: Role;
  name: string;
  email: string;
  initials: string;
  badgeText: string;
  department?: string;
  facultyId?: string;
  designation?: string;
  rollNo?: string;
}

export interface DepartmentRecord {
  id: string;
  code: string;
  name: string;
  shortName: string;
  hod: string;
  students: number;
  faculty: number;
  sections: number;
  attendance: number;
  target: number;
}

export interface AdminRequest {
  id: string;
  requestedBy: string;
  category: string;
  details: string;
  date: string;
  status: 'Pending' | 'HOD Verified' | 'Approved' | 'Rejected';
}

export interface SystemNotification {
  id: string;
  title: string;
  body: string;
  time: string;
  type: 'info' | 'warning' | 'success';
  read: boolean;
  audience: 'all' | 'super_admin' | 'hod' | 'faculty';
}

export interface StudentRecord {
  id: number;
  roll: string;
  name: string;
  department: string;
  semester: number;
  section: string;
  email: string;
  phone: string;
  parentName: string;
  parentEmail: string;
  attendancePct: number;
  feeStatus: 'Paid' | 'Pending' | 'Overdue';
}

export interface FacultyRecord {
  id: string;
  name: string;
  department: string;
  designation: string;
  email: string;
  subjects: string[];
  status: 'On Duty' | 'On Leave';
  classesCount: number;
}

export interface CorrectionRequest {
  id: string;
  faculty: string;
  subjectCode: string;
  section: string;
  dateLabel: string;
  summary: string;
  studentRoll: string;
  requestedStatus: AttendanceStatus;
  status: 'Pending' | 'Approved' | 'Rejected' | 'Submitted';
}

export interface AttendanceRosterRow {
  id: number;
  roll: string;
  name: string;
  status: AttendanceStatus;
}

export interface AttendanceSessionData {
  sessionKey: string;
  sessionType: 'morning' | 'afternoon';
  department: string;
  semester: string;
  section: string;
  subject: string;
  date: string;
  locked: boolean;
  lockedAt?: string;
  lastSavedAt: string;
  rows: AttendanceRosterRow[];
}

export interface TimetableSlot {
  id: string;
  day: string;
  time: string;
  subjectCode: string;
  subjectName: string;
  department: string;
  semester: string;
  section: string;
  room: string;
  sessionType: 'Morning' | 'Afternoon';
  faculty: string;
  status: 'Submitted' | 'Pending' | 'Upcoming';
}

export interface RecentSubmission {
  id: string;
  label: string;
  present: number;
  total: number;
  timestamp: string;
  status: 'Locked';
}

export interface ExamRecord {
  id: string;
  code: string;
  subject: string;
  department: string;
  semester: string;
  date: string;
  time: string;
  hall: string;
  status: 'Scheduled' | 'Completed' | 'Marks Pending';
}

export interface FeeRecord {
  id: string;
  roll: string;
  studentName: string;
  department: string;
  term: string;
  amount: number;
  dueDate: string;
  status: 'Paid' | 'Pending' | 'Overdue';
}
