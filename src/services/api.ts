import { authFetch } from '../lib/firebase';
import type { Role } from '../types';

export interface ApiUser {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  initials: string;
  role: Role;
  departmentId: number | null;
  departmentCode: string | null;
  departmentName: string | null;
  facultyCode: string | null;
  rollNo: string | null;
  designation: string | null;
  isActive: boolean;
}

export interface ApiDepartment {
  id: number;
  code: string;
  name: string;
  shortName: string;
  hodName: string;
  totalStudentsTarget: number;
  totalFacultyTarget: number;
  sections: number;
  attendancePct: number;
  targetPct: number;
}

export interface ApiSubject {
  id: number;
  code: string;
  name: string;
  semester: number;
  credits: number;
  facultyName: string;
  departmentCode: string;
}

export interface ApiNotification {
  id: number;
  title: string;
  body: string;
  type: 'info' | 'warning' | 'success';
  audience: string;
  read: boolean;
  createdAt: string;
}

export interface ApiTimetableSlot {
  id: number;
  dayOfWeek: string;
  timeSlot: string;
  subjectCode: string;
  subjectName: string;
  semester: string;
  section: string;
  room: string;
  sessionType: string;
  facultyName: string;
  status: string;
  departmentCode: string;
}

export interface ApiExam {
  id: number;
  subjectCode: string;
  subjectName: string;
  semester: string;
  examDate: string;
  examTime: string;
  hall: string;
  status: string;
  departmentCode: string;
}

export interface ApiRecentSubmission {
  id: number;
  label: string;
  present: number;
  total: number;
  sessionDate: string;
  sessionType: string;
  lockedAt: string | null;
  status: 'Locked';
}

export interface ApiAdminRequest {
  id: number;
  requestCode: string;
  requestedBy: string;
  category: string;
  details: string;
  dateLabel: string;
  status: 'Pending' | 'HOD Verified' | 'Approved' | 'Rejected';
}

export interface ApiCorrectionRequest {
  id: number;
  requestCode: string;
  facultyName: string;
  subjectCode: string;
  sectionLabel: string;
  dateLabel: string;
  studentRoll: string;
  requestedStatus: string;
  summary: string;
  status: 'Pending' | 'Approved' | 'Rejected' | 'Submitted';
  departmentCode: string;
  createdAt: string;
}

export interface ApiLowAttendanceStudent {
  id: number;
  rollNo: string;
  fullName: string;
  semester: number;
  section: string;
  attendancePct: number;
  parentName: string;
  parentEmail: string;
  departmentCode: string;
}

export interface ApiStudent {
  id: number;
  rollNo: string;
  fullName: string;
  semester: number;
  section: string;
  email: string;
  phone: string;
  parentName: string;
  parentEmail: string;
  attendancePct: number;
  feeStatus: string;
  departmentCode: string;
  departmentName: string;
}

export interface ApiFaculty {
  id: number;
  facultyCode: string;
  fullName: string;
  designation: string;
  email: string;
  subjectsCsv: string;
  status: string;
  classesCount: number;
  departmentCode: string;
  departmentName: string;
}

export interface ApiFeeRecord {
  id: number;
  receiptCode: string;
  term: string;
  amount: number;
  dueDate: string;
  status: string;
  paidAt: string | null;
  rollNo: string;
  studentName: string;
  departmentCode: string;
}

export interface ApiSettings {
  id: number;
  academicYear: string;
  attendanceThreshold: number;
  autoLockMinutes: number;
  parentSmsAlerts: boolean;
  sessionTimeoutMinutes: number;
}

export interface ApiAuditLog {
  id: number;
  actorEmail: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string;
  details: string;
  createdAt: string;
}

export interface ApiBootstrap {
  user: ApiUser;
  departments: ApiDepartment[];
  subjects: ApiSubject[];
  notifications: ApiNotification[];
  timetable: ApiTimetableSlot[];
  exams: ApiExam[];
  recentSubmissions: ApiRecentSubmission[];
  adminRequests: ApiAdminRequest[];
  correctionRequests: ApiCorrectionRequest[];
  lowAttendanceStudents: ApiLowAttendanceStudent[];
  notifiedStudentIds: number[];
  fees: ApiFeeRecord[];
  settings: ApiSettings;
  stats: {
    enrolledStudentRows: number;
    facultyDirectoryRows: number;
    todayCounts: {
      present: number;
      absent: number;
      late: number;
      onDuty: number;
      totalRecords: number;
    };
    totalLockedSessions: number;
  };
}

export interface AttendanceSessionPayload {
  session: {
    id: number;
    departmentCode: string;
    departmentName: string;
    subjectCode: string;
    subjectName: string;
    semester: number;
    section: string;
    sessionDate: string;
    sessionType: 'morning' | 'afternoon';
    status: 'draft' | 'locked';
    lockedAt: string | null;
    lastSavedAt: string;
    facultyName: string;
  };
  rows: Array<{
    studentId: number;
    rollNo: string;
    fullName: string;
    status: 'Present' | 'Absent' | 'Late' | 'On Duty';
  }>;
}

async function parseJson<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const erpApi = {
  bootstrap: async () => parseJson<ApiBootstrap>(await authFetch('/api/bootstrap')),
  listStudents: async (search = '', department = 'ALL') =>
    parseJson<{ students: ApiStudent[] }>(
      await authFetch(`/api/students?search=${encodeURIComponent(search)}&department=${encodeURIComponent(department)}`),
    ),
  createStudent: async (payload: {
    rollNo: string;
    fullName: string;
    departmentCode: string;
    semester: number;
    section: string;
    email: string;
    phone: string;
    parentName: string;
    parentEmail: string;
  }) =>
    parseJson<{ student: ApiStudent }>(
      await authFetch('/api/students', { method: 'POST', body: JSON.stringify(payload) }),
    ),
  listFaculty: async () => parseJson<{ faculty: ApiFaculty[] }>(await authFetch('/api/faculty')),
  createFaculty: async (payload: {
    facultyCode: string;
    fullName: string;
    departmentCode: string;
    designation: string;
    email: string;
    subjectsCsv: string;
  }) =>
    parseJson<{ faculty: ApiFaculty }>(
      await authFetch('/api/faculty', { method: 'POST', body: JSON.stringify(payload) }),
    ),
  loadAttendanceSession: async (params: {
    departmentCode: string;
    semester: number;
    section: string;
    subjectCode: string;
    date: string;
    sessionType: 'morning' | 'afternoon';
  }) => {
    const qs = new URLSearchParams({
      departmentCode: params.departmentCode,
      semester: String(params.semester),
      section: params.section,
      subjectCode: params.subjectCode,
      date: params.date,
      sessionType: params.sessionType,
    });
    return parseJson<AttendanceSessionPayload>(await authFetch(`/api/attendance/session?${qs.toString()}`));
  },
  saveAttendanceDraft: async (
    sessionId: number,
    records: Array<{ studentId: number; status: 'Present' | 'Absent' | 'Late' | 'On Duty' }>,
  ) =>
    parseJson<{ saved: boolean; lastSavedAt: string }>(
      await authFetch(`/api/attendance/session/${sessionId}/records`, {
        method: 'PUT',
        body: JSON.stringify({ records }),
      }),
    ),
  submitAttendanceSession: async (
    sessionId: number,
    records: Array<{ studentId: number; status: 'Present' | 'Absent' | 'Late' | 'On Duty' }>,
  ) =>
    parseJson<{ locked: boolean; lockedAt: string }>(
      await authFetch(`/api/attendance/session/${sessionId}/submit`, {
        method: 'POST',
        body: JSON.stringify({ records }),
      }),
    ),
  submitCorrectionRequest: async (payload: {
    sessionId?: number;
    departmentCode: string;
    subjectCode: string;
    sectionLabel: string;
    dateLabel: string;
    studentRoll: string;
    requestedStatus: 'Present' | 'Absent' | 'Late' | 'On Duty';
    summary: string;
  }) =>
    parseJson(
      await authFetch('/api/attendance/corrections', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    ),
  reviewCorrectionRequest: async (id: number, status: 'Approved' | 'Rejected') =>
    parseJson(
      await authFetch(`/api/attendance/corrections/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),
    ),
  reviewAdminRequest: async (id: number, status: 'Approved' | 'Rejected' | 'HOD Verified') =>
    parseJson(
      await authFetch(`/api/admin/requests/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),
    ),
  publishAnnouncement: async (title: string, body: string, audience = 'all') =>
    parseJson(
      await authFetch('/api/announcements', {
        method: 'POST',
        body: JSON.stringify({ title, body, audience }),
      }),
    ),
  markNotificationRead: async (id: number) =>
    parseJson(await authFetch(`/api/notifications/${id}/read`, { method: 'POST' })),
  markAllNotificationsRead: async () =>
    parseJson(await authFetch('/api/notifications/read-all', { method: 'POST' })),
  sendParentAlert: async (studentId: number) =>
    parseJson(
      await authFetch('/api/parent-alerts', {
        method: 'POST',
        body: JSON.stringify({ studentId }),
      }),
    ),
  markFeePaid: async (feeId: number) =>
    parseJson(await authFetch(`/api/fees/${feeId}/pay`, { method: 'PATCH' })),
  updateSettings: async (settings: Partial<ApiSettings>) =>
    parseJson(await authFetch('/api/settings', { method: 'PATCH', body: JSON.stringify(settings) })),
  listUsers: async () =>
    parseJson<{
      users: Array<{
        id: number;
        email: string;
        fullName: string;
        role: Role;
        isActive: boolean;
        designation: string | null;
        departmentCode: string | null;
      }>;
    }>(await authFetch('/api/admin/users')),
  updateUserRole: async (userId: number, role: Role) =>
    parseJson(
      await authFetch(`/api/admin/users/${userId}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ role }),
      }),
    ),
  listAuditLogs: async () =>
    parseJson<{ logs: ApiAuditLog[] }>(await authFetch('/api/audit-logs')),
  downloadAttendanceCsv: async (department = 'ALL') => {
    const res = await authFetch(`/api/reports/attendance.csv?department=${encodeURIComponent(department)}`);
    if (!res.ok) throw new Error('Failed to export CSV report.');
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sxiet-attendance-${department.toLowerCase()}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },
};
