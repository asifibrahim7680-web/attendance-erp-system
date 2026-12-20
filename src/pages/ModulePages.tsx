import React, { useEffect, useState } from 'react';
import { Icon } from '../components/Icon';
import { Modal } from '../components/Modal';
import { useErp } from '../context/ErpContext';
import {
  erpApi,
  type ApiAuditLog,
  type ApiFaculty,
  type ApiStudent,
} from '../services/api';
import type { Role } from '../types';

export function StudentsModule() {
  const { data, globalSearch, showToast } = useErp();
  const [students, setStudents] = useState<ApiStudent[]>([]);
  const [loading, setLoading] = useState(true);
  const [deptFilter, setDeptFilter] = useState('ALL');
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({
    rollNo: '',
    fullName: '',
    departmentCode: 'CSE',
    semester: 5,
    section: 'A',
    email: '',
    phone: '+91 98401 00000',
    parentName: '',
    parentEmail: '',
  });
  const [saving, setSaving] = useState(false);

  const canManage = data?.user.role === 'super_admin' || data?.user.role === 'hod';

  const load = async () => {
    setLoading(true);
    try {
      const res = await erpApi.listStudents(globalSearch, deptFilter);
      setStudents(res.students);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to load students.', 'warning');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deptFilter, globalSearch]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await erpApi.createStudent(form);
      setAddOpen(false);
      setForm({
        rollNo: '',
        fullName: '',
        departmentCode: 'CSE',
        semester: 5,
        section: 'A',
        email: '',
        phone: '+91 98401 00000',
        parentName: '',
        parentEmail: '',
      });
      await load();
      showToast('Student enrolled in PostgreSQL.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to add student.', 'warning');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-gutter-md">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
        <div>
          <h1 className="font-headline text-headline-lg text-light-on-surface">Student Management</h1>
          <p className="font-body text-body-md text-light-on-surface-variant mt-gutter-xs">
            Directory of enrolled engineering students synced from PostgreSQL.
          </p>
        </div>
        <div className="flex items-center gap-gutter-sm">
          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="rounded-sm border border-light-outline bg-light-surface px-gutter-sm py-2 font-label text-label-md"
          >
            <option value="ALL">All Departments</option>
            <option value="CSE">CSE</option>
            <option value="IT">IT</option>
            <option value="ECE">ECE</option>
            <option value="ME">ME</option>
          </select>
          {canManage && (
            <button
              type="button"
              onClick={() => setAddOpen(true)}
              className="inline-flex items-center gap-gutter-sm px-gutter-md py-2 rounded-sm bg-light-secondary text-light-on-secondary hover:bg-light-primary font-label text-label-lg whitespace-nowrap"
            >
              <Icon name="person_add" size={18} />
              <span>Add Student</span>
            </button>
          )}
        </div>
      </div>

      <div className="bg-light-surface border border-light-outline-variant rounded shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
              <tr>
                <th className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant">Roll No.</th>
                <th className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant">Student Name</th>
                <th className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant">Dept / Sem</th>
                <th className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant">Attendance</th>
                <th className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant">Fees</th>
                <th className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant">Guardian</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant">
              {loading ? (
                <tr><td colSpan={6} className="px-gutter-md py-gutter-lg text-center text-light-on-surface-variant">Loading students...</td></tr>
              ) : students.length === 0 ? (
                <tr><td colSpan={6} className="px-gutter-md py-gutter-lg text-center text-light-on-surface-variant">No students found.</td></tr>
              ) : (
                students.map((s) => (
                  <tr key={s.id} className="hover:bg-light-surface-container-low">
                    <td className="px-gutter-md py-gutter-sm font-mono text-mono-md tabular-nums whitespace-nowrap">{s.rollNo}</td>
                    <td className="px-gutter-md py-gutter-sm">
                      <p className="font-body text-body-md text-light-on-surface">{s.fullName}</p>
                      <p className="font-body text-body-sm text-light-on-surface-variant">{s.email}</p>
                    </td>
                    <td className="px-gutter-md py-gutter-sm font-body text-body-sm whitespace-nowrap">
                      {s.departmentCode} • Sem {s.semester}{s.section}
                    </td>
                    <td className="px-gutter-md py-gutter-sm font-mono text-mono-sm tabular-nums">
                      <span
                        className={`px-gutter-sm py-0.5 rounded-full ${
                          s.attendancePct < 75
                            ? 'bg-danger-container text-on-danger-container'
                            : 'bg-success-container text-on-success-container'
                        }`}
                      >
                        {s.attendancePct.toFixed(1)}%
                      </span>
                    </td>
                    <td className="px-gutter-md py-gutter-sm">
                      <span
                        className={`px-gutter-sm py-0.5 rounded-full font-label text-label-sm ${
                          s.feeStatus === 'Paid'
                            ? 'bg-success-container text-on-success-container'
                            : s.feeStatus === 'Overdue'
                              ? 'bg-danger-container text-on-danger-container'
                              : 'bg-warning-container text-on-warning-container'
                        }`}
                      >
                        {s.feeStatus}
                      </span>
                    </td>
                    <td className="px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-surface-variant">
                      {s.parentName}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={addOpen} title="Enroll New Student" onClose={() => setAddOpen(false)}>
        <form onSubmit={(e) => void handleAdd(e)} className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm">Roll No.</span>
            <input required value={form.rollNo} onChange={(e) => setForm({ ...form, rollNo: e.target.value })} placeholder="25CS101" className="rounded-sm border border-light-outline px-3 py-1.5 font-mono text-mono-md" />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm">Full Name</span>
            <input required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} placeholder="Full name" className="rounded-sm border border-light-outline px-3 py-1.5" />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm">Department</span>
            <select value={form.departmentCode} onChange={(e) => setForm({ ...form, departmentCode: e.target.value })} className="rounded-sm border border-light-outline px-3 py-1.5">
              <option value="CSE">CSE</option>
              <option value="IT">IT</option>
              <option value="ECE">ECE</option>
              <option value="ME">ME</option>
            </select>
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Semester</span>
              <input type="number" min={1} max={8} value={form.semester} onChange={(e) => setForm({ ...form, semester: Number(e.target.value) })} className="rounded-sm border border-light-outline px-3 py-1.5" />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Section</span>
              <input required value={form.section} onChange={(e) => setForm({ ...form, section: e.target.value })} className="rounded-sm border border-light-outline px-3 py-1.5" />
            </label>
          </div>
          <label className="flex flex-col gap-1 sm:col-span-2">
            <span className="font-label text-label-sm">Institutional Email</span>
            <input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="roll@sxiet.edu" className="rounded-sm border border-light-outline px-3 py-1.5" />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm">Parent Name</span>
            <input value={form.parentName} onChange={(e) => setForm({ ...form, parentName: e.target.value })} className="rounded-sm border border-light-outline px-3 py-1.5" />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm">Parent Email</span>
            <input type="email" value={form.parentEmail} onChange={(e) => setForm({ ...form, parentEmail: e.target.value })} className="rounded-sm border border-light-outline px-3 py-1.5" />
          </label>
          <div className="sm:col-span-2 flex justify-end gap-gutter-sm pt-2">
            <button type="button" onClick={() => setAddOpen(false)} className="px-gutter-md py-2 rounded-sm border border-light-outline font-label text-label-md">Cancel</button>
            <button type="submit" disabled={saving} className="px-gutter-md py-2 rounded-sm bg-light-secondary text-light-on-secondary font-label text-label-md">
              {saving ? 'Saving...' : 'Enroll Student'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function FacultyModule() {
  const { showToast } = useErp();
  const [faculty, setFaculty] = useState<ApiFaculty[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void erpApi
      .listFaculty()
      .then((res) => setFaculty(res.faculty))
      .catch((err) => showToast(err instanceof Error ? err.message : 'Failed to load faculty.', 'warning'))
      .finally(() => setLoading(false));
  }, [showToast]);

  return (
    <div className="flex flex-col gap-gutter-md">
      <div>
        <h1 className="font-headline text-headline-lg text-light-on-surface">Faculty Management</h1>
        <p className="font-body text-body-md text-light-on-surface-variant mt-gutter-xs">
          Assigned professors, subject allocations, and duty status across departments.
        </p>
      </div>
      <div className="bg-light-surface border border-light-outline-variant rounded shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
              <tr>
                <th className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant">Faculty ID</th>
                <th className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant">Name</th>
                <th className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant">Dept</th>
                <th className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant">Designation</th>
                <th className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant">Subjects</th>
                <th className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant">
              {loading ? (
                <tr><td colSpan={6} className="px-gutter-md py-gutter-lg text-center">Loading faculty directory...</td></tr>
              ) : (
                faculty.map((f) => (
                  <tr key={f.id} className="hover:bg-light-surface-container-low">
                    <td className="px-gutter-md py-gutter-sm font-mono text-mono-sm whitespace-nowrap">{f.facultyCode}</td>
                    <td className="px-gutter-md py-gutter-sm font-body text-body-md">{f.fullName}</td>
                    <td className="px-gutter-md py-gutter-sm font-body text-body-sm">{f.departmentCode}</td>
                    <td className="px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-surface-variant">{f.designation}</td>
                    <td className="px-gutter-md py-gutter-sm font-mono text-mono-sm">{f.subjectsCsv.split(',').join(', ')}</td>
                    <td className="px-gutter-md py-gutter-sm">
                      <span
                        className={`px-gutter-sm py-0.5 rounded-full font-label text-label-sm ${
                          f.status === 'On Duty'
                            ? 'bg-success-container text-on-success-container'
                            : 'bg-warning-container text-on-warning-container'
                        }`}
                      >
                        {f.status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function DepartmentsModule() {
  const { data } = useErp();
  if (!data) return null;
  return (
    <div className="flex flex-col gap-gutter-md">
      <div>
        <h1 className="font-headline text-headline-lg text-light-on-surface">Department Management</h1>
        <p className="font-body text-body-md text-light-on-surface-variant mt-gutter-xs">
          Overview of all {data.departments.length} engineering branches and semester attendance targets.
        </p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-md">
        {data.departments.map((d) => (
          <article key={d.id} className="bg-light-surface border border-light-outline-variant rounded p-gutter-lg shadow-sm flex flex-col gap-gutter-sm">
            <div className="flex items-center justify-between">
              <span className="font-mono text-mono-sm px-gutter-sm py-0.5 rounded bg-light-primary-container text-light-on-primary-container">
                {d.code}
              </span>
              <span className="font-mono text-mono-md tabular-nums text-light-on-surface">
                {d.attendancePct.toFixed(1)}%
              </span>
            </div>
            <h2 className="font-title text-title-lg text-light-on-surface">{d.shortName}</h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">HOD: {d.hodName}</p>
            <div className="pt-gutter-xs border-t border-light-outline-variant flex justify-between font-body text-body-sm text-light-on-surface-variant tabular-nums">
              <span>{d.totalStudentsTarget} Students</span>
              <span>{d.totalFacultyTarget} Faculty</span>
              <span>{d.sections} Sections</span>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

export function AcademicsModule() {
  const { data } = useErp();
  if (!data) return null;
  return (
    <div className="flex flex-col gap-gutter-md">
      <div>
        <h1 className="font-headline text-headline-lg text-light-on-surface">Academic Management</h1>
        <p className="font-body text-body-md text-light-on-surface-variant mt-gutter-xs">
          Active courses, credit matrix, and assigned faculty for {data.settings.academicYear}.
        </p>
      </div>
      <div className="bg-light-surface border border-light-outline-variant rounded shadow-sm overflow-hidden">
        <table className="w-full text-left border-collapse">
          <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
            <tr>
              <th className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant">Code</th>
              <th className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant">Subject Name</th>
              <th className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant">Department</th>
              <th className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant">Semester</th>
              <th className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant">Credits</th>
              <th className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant">Assigned Faculty</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-light-outline-variant">
            {data.subjects.map((sub) => (
              <tr key={sub.id} className="hover:bg-light-surface-container-low">
                <td className="px-gutter-md py-gutter-sm font-mono text-mono-md">{sub.code}</td>
                <td className="px-gutter-md py-gutter-sm font-body text-body-md">{sub.name}</td>
                <td className="px-gutter-md py-gutter-sm font-body text-body-sm">{sub.departmentCode}</td>
                <td className="px-gutter-md py-gutter-sm font-body text-body-sm">Sem {sub.semester}</td>
                <td className="px-gutter-md py-gutter-sm font-mono text-mono-sm tabular-nums">{sub.credits}</td>
                <td className="px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-surface-variant">{sub.facultyName}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function TimetableModule() {
  const { data } = useErp();
  if (!data) return null;
  return (
    <div className="flex flex-col gap-gutter-md">
      <div>
        <h1 className="font-headline text-headline-lg text-light-on-surface">Timetable Management</h1>
        <p className="font-body text-body-md text-light-on-surface-variant mt-gutter-xs">
          Scheduled lectures and lab sessions across the week.
        </p>
      </div>
      <div className="bg-light-surface border border-light-outline-variant rounded shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
              <tr>
                <th className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant">Day</th>
                <th className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant">Time</th>
                <th className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant">Subject</th>
                <th className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant">Class &amp; Room</th>
                <th className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant">Session</th>
                <th className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant">
              {data.timetable.map((slot) => (
                <tr key={slot.id} className="hover:bg-light-surface-container-low">
                  <td className="px-gutter-md py-gutter-sm font-title text-title-md">{slot.dayOfWeek}</td>
                  <td className="px-gutter-md py-gutter-sm font-mono text-mono-sm tabular-nums whitespace-nowrap">{slot.timeSlot}</td>
                  <td className="px-gutter-md py-gutter-sm font-body text-body-md">{slot.subjectCode} — {slot.subjectName}</td>
                  <td className="px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-surface-variant">{slot.departmentCode} {slot.semester} {slot.section} • {slot.room}</td>
                  <td className="px-gutter-md py-gutter-sm font-body text-body-sm">{slot.sessionType}</td>
                  <td className="px-gutter-md py-gutter-sm">
                    <span
                      className={`px-gutter-sm py-0.5 rounded-full font-label text-label-sm ${
                        slot.status === 'Submitted'
                          ? 'bg-success-container text-on-success-container'
                          : slot.status === 'Pending'
                            ? 'bg-warning-container text-on-warning-container'
                            : 'bg-info-container text-on-info-container'
                      }`}
                    >
                      {slot.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function ExaminationModule() {
  const { data } = useErp();
  if (!data) return null;
  return (
    <div className="flex flex-col gap-gutter-md">
      <div>
        <h1 className="font-headline text-headline-lg text-light-on-surface">Examination Management</h1>
        <p className="font-body text-body-md text-light-on-surface-variant mt-gutter-xs">
          Odd Semester university theory schedule and hall allocations.
        </p>
      </div>
      <div className="bg-light-surface border border-light-outline-variant rounded shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
              <tr>
                <th className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant">Course</th>
                <th className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant">Date &amp; Time</th>
                <th className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant">Dept / Sem</th>
                <th className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant">Exam Hall</th>
                <th className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant">
              {data.exams.map((ex) => (
                <tr key={ex.id} className="hover:bg-light-surface-container-low">
                  <td className="px-gutter-md py-gutter-sm">
                    <p className="font-title text-title-md">{ex.subjectCode} — {ex.subjectName}</p>
                  </td>
                  <td className="px-gutter-md py-gutter-sm font-mono text-mono-sm tabular-nums whitespace-nowrap">
                    {ex.examDate} • {ex.examTime}
                  </td>
                  <td className="px-gutter-md py-gutter-sm font-body text-body-sm">{ex.departmentCode} • {ex.semester}</td>
                  <td className="px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-surface-variant">{ex.hall}</td>
                  <td className="px-gutter-md py-gutter-sm">
                    <span
                      className={`px-gutter-sm py-0.5 rounded-full font-label text-label-sm ${
                        ex.status === 'Completed'
                          ? 'bg-success-container text-on-success-container'
                          : ex.status === 'Marks Pending'
                            ? 'bg-warning-container text-on-warning-container'
                            : 'bg-info-container text-on-info-container'
                      }`}
                    >
                      {ex.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function FeesModule() {
  const { data, refreshData, showToast } = useErp();
  if (!data) return null;
  const isAdmin = data.user.role === 'super_admin';

  const handlePay = async (id: number) => {
    try {
      await erpApi.markFeePaid(id);
      await refreshData();
      showToast('Fee receipt reconciled as Paid.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update fee record.', 'warning');
    }
  };

  return (
    <div className="flex flex-col gap-gutter-md">
      <div>
        <h1 className="font-headline text-headline-lg text-light-on-surface">Fees Management</h1>
        <p className="font-body text-body-md text-light-on-surface-variant mt-gutter-xs">
          Tuition fee receipts and payment reconciliation ledger.
        </p>
      </div>
      <div className="bg-light-surface border border-light-outline-variant rounded shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
              <tr>
                <th className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant">Receipt</th>
                <th className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant">Student</th>
                <th className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant">Amount</th>
                <th className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant">Due Date</th>
                <th className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant">Status</th>
                {isAdmin && <th className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant text-right">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant">
              {data.fees.map((f) => (
                <tr key={f.id} className="hover:bg-light-surface-container-low">
                  <td className="px-gutter-md py-gutter-sm font-mono text-mono-sm whitespace-nowrap">{f.receiptCode}</td>
                  <td className="px-gutter-md py-gutter-sm font-body text-body-md">{f.rollNo} — {f.studentName}</td>
                  <td className="px-gutter-md py-gutter-sm font-mono text-mono-md tabular-nums">₹{f.amount.toLocaleString()}</td>
                  <td className="px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-surface-variant">{f.dueDate}</td>
                  <td className="px-gutter-md py-gutter-sm">
                    <span
                      className={`px-gutter-sm py-0.5 rounded-full font-label text-label-sm ${
                        f.status === 'Paid'
                          ? 'bg-success-container text-on-success-container'
                          : f.status === 'Overdue'
                            ? 'bg-danger-container text-on-danger-container'
                            : 'bg-warning-container text-on-warning-container'
                      }`}
                    >
                      {f.status}
                    </span>
                  </td>
                  {isAdmin && (
                    <td className="px-gutter-md py-gutter-sm text-right">
                      {f.status !== 'Paid' && (
                        <button
                          type="button"
                          onClick={() => void handlePay(f.id)}
                          className="font-label text-label-md text-light-secondary hover:underline"
                        >
                          Mark Paid
                        </button>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function ReportsModule() {
  const { data, showToast } = useErp();
  if (!data) return null;

  const exportCsv = async (dept: string) => {
    try {
      await erpApi.downloadAttendanceCsv(dept);
      showToast(`Exported ${dept} attendance report as CSV.`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Export failed.', 'warning');
    }
  };

  return (
    <div className="flex flex-col gap-gutter-md">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
        <div>
          <h1 className="font-headline text-headline-lg text-light-on-surface">Reports &amp; Analytics</h1>
          <p className="font-body text-body-md text-light-on-surface-variant mt-gutter-xs">
            Export live PostgreSQL attendance summaries by department.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void exportCsv('ALL')}
          className="inline-flex items-center gap-gutter-sm px-gutter-md py-gutter-sm rounded-sm bg-light-secondary text-light-on-secondary hover:bg-light-primary font-label text-label-lg whitespace-nowrap"
        >
          <Icon name="download" size={18} />
          <span>Export All Departments (CSV)</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-md">
        {data.departments.map((d) => (
          <div key={d.id} className="bg-light-surface border border-light-outline-variant rounded p-gutter-lg shadow-sm flex flex-col gap-gutter-sm">
            <div className="flex items-center justify-between">
              <h2 className="font-title text-title-lg text-light-on-surface">{d.shortName}</h2>
              <span className="font-mono text-mono-md tabular-nums">{d.attendancePct.toFixed(1)}%</span>
            </div>
            <div className="w-full h-2.5 bg-light-surface-container rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full ${d.attendancePct < d.targetPct ? 'bg-warning' : 'bg-light-secondary'}`}
                style={{ width: `${Math.min(100, d.attendancePct)}%` }}
              />
            </div>
            <button
              type="button"
              onClick={() => void exportCsv(d.code)}
              className="mt-1 self-start font-label text-label-md text-light-secondary hover:underline inline-flex items-center gap-1"
            >
              <Icon name="download" size={16} />
              <span>Download {d.code} CSV</span>
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export function NotificationsModule() {
  const { data, refreshData, showToast } = useErp();
  if (!data) return null;

  const markRead = async (id: number) => {
    try {
      await erpApi.markNotificationRead(id);
      await refreshData();
    } catch {
      showToast('Failed to update notification.', 'warning');
    }
  };

  const markAll = async () => {
    try {
      await erpApi.markAllNotificationsRead();
      await refreshData();
      showToast('All notifications marked read.', 'info');
    } catch {
      showToast('Failed to update notifications.', 'warning');
    }
  };

  return (
    <div className="flex flex-col gap-gutter-md">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-headline text-headline-lg text-light-on-surface">Notifications</h1>
          <p className="font-body text-body-md text-light-on-surface-variant mt-gutter-xs">
            Announcements, attendance lock events, and shortage alerts.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void markAll()}
          className="px-gutter-md py-2 rounded-sm border border-light-outline bg-light-surface hover:bg-light-surface-container-low font-label text-label-md"
        >
          Mark All Read
        </button>
      </div>
      <div className="bg-light-surface border border-light-outline-variant rounded shadow-sm divide-y divide-light-outline-variant">
        {data.notifications.map((n) => (
          <div
            key={n.id}
            className={`p-gutter-md flex items-start justify-between gap-gutter-md ${n.read ? 'opacity-70' : ''}`}
          >
            <div>
              <p className="font-title text-title-md text-light-on-surface">{n.title}</p>
              <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">{n.body}</p>
            </div>
            {!n.read && (
              <button
                type="button"
                onClick={() => void markRead(n.id)}
                className="font-label text-label-sm text-light-secondary hover:underline whitespace-nowrap"
              >
                Mark Read
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export function SettingsModule() {
  const { data, refreshData, showToast } = useErp();
  const [threshold, setThreshold] = useState(data?.settings.attendanceThreshold ?? 75);
  const [autoLock, setAutoLock] = useState(data?.settings.autoLockMinutes ?? 30);
  const [timeoutMin, setTimeoutMin] = useState(data?.settings.sessionTimeoutMinutes ?? 30);
  const [smsAlerts, setSmsAlerts] = useState(data?.settings.parentSmsAlerts ?? true);
  const [auditLogs, setAuditLogs] = useState<ApiAuditLog[]>([]);
  const [usersList, setUsersList] = useState<
    Array<{ id: number; email: string; fullName: string; role: Role; designation: string | null }>
  >([]);

  const isAdmin = data?.user.role === 'super_admin';
  const canViewAudit = isAdmin || data?.user.role === 'hod';

  useEffect(() => {
    if (canViewAudit) {
      void erpApi.listAuditLogs().then((res) => setAuditLogs(res.logs)).catch(() => {});
    }
    if (isAdmin) {
      void erpApi.listUsers().then((res) => setUsersList(res.users)).catch(() => {});
    }
  }, [canViewAudit, isAdmin]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await erpApi.updateSettings({
        attendanceThreshold: threshold,
        autoLockMinutes: autoLock,
        sessionTimeoutMinutes: timeoutMin,
        parentSmsAlerts: smsAlerts,
      });
      await refreshData();
      showToast('Settings saved to PostgreSQL.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save settings.', 'warning');
    }
  };

  const handleRoleChange = async (userId: number, role: Role) => {
    try {
      await erpApi.updateUserRole(userId, role);
      const res = await erpApi.listUsers();
      setUsersList(res.users);
      showToast('User role updated and audited.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to change role.', 'warning');
    }
  };

  return (
    <div className="flex flex-col gap-gutter-lg">
      <div>
        <h1 className="font-headline text-headline-lg text-light-on-surface">Settings &amp; Audit Logs</h1>
        <p className="font-body text-body-md text-light-on-surface-variant mt-gutter-xs">
          Institutional attendance policies, user access roles, and immutable activity logs.
        </p>
      </div>

      {isAdmin && (
        <form
          onSubmit={(e) => void handleSave(e)}
          className="bg-light-surface border border-light-outline-variant rounded p-gutter-lg shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md"
        >
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-md">Min. Attendance Threshold (%)</span>
            <input type="number" min={50} max={95} value={threshold} onChange={(e) => setThreshold(Number(e.target.value))} className="rounded-sm border border-light-outline px-3 py-2 font-mono" />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-md">Auto-Lock Window (min)</span>
            <input type="number" min={5} max={180} value={autoLock} onChange={(e) => setAutoLock(Number(e.target.value))} className="rounded-sm border border-light-outline px-3 py-2 font-mono" />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-md">Session Timeout (min)</span>
            <input type="number" min={10} max={120} value={timeoutMin} onChange={(e) => setTimeoutMin(Number(e.target.value))} className="rounded-sm border border-light-outline px-3 py-2 font-mono" />
          </label>
          <div className="flex flex-col justify-between gap-2">
            <label className="inline-flex items-center gap-2 pt-5">
              <input type="checkbox" checked={smsAlerts} onChange={(e) => setSmsAlerts(e.target.checked)} className="rounded-sm" />
              <span className="font-body text-body-sm">Enable Parent Shortage Alerts</span>
            </label>
            <button type="submit" className="px-gutter-md py-2 rounded-sm bg-light-secondary text-light-on-secondary hover:bg-light-primary font-label text-label-md">
              Save Policies
            </button>
          </div>
        </form>
      )}

      {isAdmin && usersList.length > 0 && (
        <div className="bg-light-surface border border-light-outline-variant rounded shadow-sm overflow-hidden">
          <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant">
            <h2 className="font-headline text-headline-md text-light-on-surface">Role-Based Access Control</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                <tr>
                  <th className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant">User</th>
                  <th className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant">Email</th>
                  <th className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant">Assigned Role</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {usersList.map((u) => (
                  <tr key={u.id}>
                    <td className="px-gutter-md py-gutter-sm font-body text-body-md">{u.fullName}</td>
                    <td className="px-gutter-md py-gutter-sm font-mono text-mono-sm text-light-on-surface-variant">{u.email}</td>
                    <td className="px-gutter-md py-gutter-sm">
                      <select
                        value={u.role}
                        onChange={(e) => void handleRoleChange(u.id, e.target.value as Role)}
                        className="rounded-sm border border-light-outline px-2 py-1 font-label text-label-sm"
                      >
                        <option value="super_admin">Super Admin</option>
                        <option value="hod">HOD</option>
                        <option value="faculty">Faculty</option>
                        <option value="student">Student</option>
                        <option value="parent">Parent</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {canViewAudit && (
        <div className="bg-light-surface border border-light-outline-variant rounded shadow-sm overflow-hidden">
          <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant">
            <h2 className="font-headline text-headline-md text-light-on-surface">Audit Trail</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                <tr>
                  <th className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant">Timestamp</th>
                  <th className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant">Actor</th>
                  <th className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant">Action</th>
                  <th className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="px-gutter-md py-gutter-sm font-mono text-mono-sm whitespace-nowrap">
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                    <td className="px-gutter-md py-gutter-sm font-body text-body-sm">
                      {log.actorEmail} ({log.actorRole})
                    </td>
                    <td className="px-gutter-md py-gutter-sm font-mono text-mono-sm">{log.action}</td>
                    <td className="px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-surface-variant">
                      {log.details}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
