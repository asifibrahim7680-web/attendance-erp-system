import React, { useCallback, useEffect, useState } from 'react';
import { Icon } from '../components/Icon';
import { Modal } from '../components/Modal';
import { useErp } from '../context/ErpContext';
import { erpApi, type AttendanceSessionPayload } from '../services/api';
import type { AttendanceStatus } from '../types';

const STATUS_LIST: AttendanceStatus[] = ['Present', 'Absent', 'Late', 'On Duty'];

function badgeClass(status: AttendanceStatus): string {
  if (status === 'Present') return 'bg-success-container text-on-success-container';
  if (status === 'Absent') return 'bg-danger-container text-on-danger-container';
  if (status === 'Late') return 'bg-warning-container text-on-warning-container';
  return 'bg-info-container text-on-info-container';
}

export function AttendanceManagement() {
  const { refreshData, showToast } = useErp();

  const [sessionType, setSessionType] = useState<'morning' | 'afternoon'>('afternoon');
  const [departmentCode, setDepartmentCode] = useState('CSE');
  const [semester, setSemester] = useState(5);
  const [section, setSection] = useState('A');
  const [subjectCode, setSubjectCode] = useState('CS501');
  const [date, setDate] = useState('2026-12-20');

  const [payload, setPayload] = useState<AttendanceSessionPayload | null>(null);
  const [rows, setRows] = useState<AttendanceSessionPayload['rows']>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | AttendanceStatus>('ALL');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [correctionOpen, setCorrectionOpen] = useState(false);
  const [corrRoll, setCorrRoll] = useState('');
  const [corrStatus, setCorrStatus] = useState<AttendanceStatus>('On Duty');
  const [corrReason, setCorrReason] = useState('');

  const loadSession = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const next = await erpApi.loadAttendanceSession({
        departmentCode,
        semester,
        section,
        subjectCode,
        date,
        sessionType,
      });
      setPayload(next);
      setRows(next.rows);
      if (next.rows.length > 0) setCorrRoll(next.rows[0].rollNo);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load session from database.');
    } finally {
      setLoading(false);
    }
  }, [departmentCode, semester, section, subjectCode, date, sessionType]);

  useEffect(() => {
    void loadSession();
  }, [loadSession]);

  const isLocked = payload?.session.status === 'locked';

  const switchTab = (next: 'morning' | 'afternoon') => {
    setSessionType(next);
    if (next === 'morning') {
      setSubjectCode('CS504');
      setSection('B');
    } else {
      setSubjectCode('CS501');
      setSection('A');
    }
  };

  const setStudentStatus = (studentId: number, status: AttendanceStatus) => {
    if (isLocked) return;
    setRows((prev) => prev.map((r) => (r.studentId === studentId ? { ...r, status } : r)));
  };

  const markAll = (status: AttendanceStatus) => {
    if (isLocked) return;
    setRows((prev) => prev.map((r) => ({ ...r, status })));
    showToast(`Marked all rows as ${status} (unsaved draft).`, 'info');
  };

  const resetDraft = () => {
    if (isLocked) return;
    setRows((prev) => prev.map((r) => ({ ...r, status: 'Present' })));
    showToast('Draft reset to default Present.', 'info');
  };

  const handleSaveDraft = async () => {
    if (!payload || isLocked) return;
    setSaving(true);
    try {
      const res = await erpApi.saveAttendanceDraft(
        payload.session.id,
        rows.map((r) => ({ studentId: r.studentId, status: r.status })),
      );
      setPayload((prev) =>
        prev ? { ...prev, session: { ...prev.session, lastSavedAt: res.lastSavedAt } } : prev,
      );
      showToast('Attendance draft saved to PostgreSQL.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save draft.', 'warning');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmLock = async () => {
    if (!payload || isLocked) return;
    setSaving(true);
    try {
      const res = await erpApi.submitAttendanceSession(
        payload.session.id,
        rows.map((r) => ({ studentId: r.studentId, status: r.status })),
      );
      setPayload((prev) =>
        prev
          ? {
              ...prev,
              session: {
                ...prev.session,
                status: 'locked',
                lockedAt: res.lockedAt,
                lastSavedAt: res.lockedAt,
              },
            }
          : prev,
      );
      setConfirmOpen(false);
      await refreshData();
      showToast(`${sessionType === 'afternoon' ? 'Afternoon' : 'Morning'} attendance submitted and locked.`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to submit attendance.', 'warning');
    } finally {
      setSaving(false);
    }
  };

  const handleCorrectionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payload) return;
    setSaving(true);
    try {
      await erpApi.submitCorrectionRequest({
        sessionId: payload.session.id,
        departmentCode: payload.session.departmentCode,
        subjectCode: payload.session.subjectCode,
        sectionLabel: `Sem ${payload.session.semester} Sec ${payload.session.section}`,
        dateLabel: `${payload.session.sessionDate} ${payload.session.sessionType === 'morning' ? 'Morning' : 'Afternoon'}`,
        studentRoll: corrRoll,
        requestedStatus: corrStatus,
        summary: `${payload.session.subjectCode} • Sem ${payload.session.semester} Sec ${payload.session.section} — Mark ${corrRoll} ${corrStatus}${corrReason ? ` (${corrReason})` : ''}`,
      });
      setCorrectionOpen(false);
      setCorrReason('');
      await refreshData();
      showToast('Correction request submitted to HOD.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to send request.', 'warning');
    } finally {
      setSaving(false);
    }
  };

  const filteredRows = rows.filter((r) => {
    const q = search.toLowerCase().trim();
    const matchQ = !q || r.fullName.toLowerCase().includes(q) || r.rollNo.toLowerCase().includes(q);
    const matchF = statusFilter === 'ALL' || r.status === statusFilter;
    return matchQ && matchF;
  });

  const countTotal = rows.length;
  const countPresent = rows.filter((r) => r.status === 'Present').length;
  const countAbsent = rows.filter((r) => r.status === 'Absent').length;
  const countLate = rows.filter((r) => r.status === 'Late').length;
  const countOnDuty = rows.filter((r) => r.status === 'On Duty').length;

  const formattedSavedTime = payload?.session.lastSavedAt
    ? new Date(payload.session.lastSavedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : '—';

  return (
    <div className="flex flex-col gap-gutter-md">
      {/* Page Header + Session Status */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
        <div>
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <h1 className="font-headline text-headline-lg text-light-on-surface">
              Attendance Management
            </h1>
            <span
              className={`px-gutter-sm py-gutter-xs rounded-full font-label text-label-sm whitespace-nowrap ${
                isLocked
                  ? 'bg-success-container text-on-success-container'
                  : 'bg-warning-container text-on-warning-container'
              }`}
            >
              {isLocked ? 'Submitted & Locked' : 'Pending Submission'}
            </span>
          </div>
          <p className="font-body text-body-md text-light-on-surface-variant mt-gutter-xs">
            Mark and verify student attendance by session. Submitted records lock automatically after confirmation.
          </p>
        </div>

        {/* Morning / Afternoon Session Tabs */}
        <div
          role="tablist"
          aria-label="Attendance session"
          className="inline-flex items-center gap-gutter-xs p-gutter-xs rounded bg-light-surface-container-low border border-light-outline-variant self-start"
        >
          <button
            type="button"
            role="tab"
            aria-selected={sessionType === 'morning'}
            onClick={() => switchTab('morning')}
            className={`px-gutter-md py-1.5 rounded-sm font-label text-label-md whitespace-nowrap ${
              sessionType === 'morning'
                ? 'bg-light-surface text-light-primary shadow-sm'
                : 'text-light-on-surface'
            }`}
          >
            Morning (Locked)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={sessionType === 'afternoon'}
            onClick={() => switchTab('afternoon')}
            className={`px-gutter-md py-1.5 rounded-sm font-label text-label-md whitespace-nowrap ${
              sessionType === 'afternoon'
                ? 'bg-light-surface text-light-primary shadow-sm'
                : 'text-light-on-surface'
            }`}
          >
            Afternoon (Active)
          </button>
        </div>
      </div>

      {/* Selection Area */}
      <section className="bg-light-surface border border-light-outline-variant rounded p-gutter-md shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-gutter-md">
        <label className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-sm text-light-on-surface-variant">Department</span>
          <select
            value={departmentCode}
            onChange={(e) => setDepartmentCode(e.target.value)}
            className="rounded-sm border border-light-outline bg-light-surface px-gutter-sm py-1.5 font-body text-body-md text-light-on-surface focus:border-light-secondary focus:ring-1 focus:ring-light-secondary"
          >
            <option value="CSE">Computer Science (CSE)</option>
            <option value="IT">Information Technology (IT)</option>
            <option value="ECE">Electronics &amp; Comm. (ECE)</option>
            <option value="ME">Mechanical Engg. (ME)</option>
          </select>
        </label>
        <label className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-sm text-light-on-surface-variant">Semester</span>
          <select
            value={semester}
            onChange={(e) => setSemester(Number(e.target.value))}
            className="rounded-sm border border-light-outline bg-light-surface px-gutter-sm py-1.5 font-body text-body-md text-light-on-surface focus:border-light-secondary focus:ring-1 focus:ring-light-secondary"
          >
            <option value={5}>Semester 5</option>
            <option value={3}>Semester 3</option>
          </select>
        </label>
        <label className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-sm text-light-on-surface-variant">Section</span>
          <select
            value={section}
            onChange={(e) => setSection(e.target.value)}
            className="rounded-sm border border-light-outline bg-light-surface px-gutter-sm py-1.5 font-body text-body-md text-light-on-surface focus:border-light-secondary focus:ring-1 focus:ring-light-secondary"
          >
            <option value="A">Section A</option>
            <option value="B">Section B</option>
          </select>
        </label>
        <label className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-sm text-light-on-surface-variant">Subject</span>
          <select
            value={subjectCode}
            onChange={(e) => setSubjectCode(e.target.value)}
            className="rounded-sm border border-light-outline bg-light-surface px-gutter-sm py-1.5 font-body text-body-md text-light-on-surface focus:border-light-secondary focus:ring-1 focus:ring-light-secondary"
          >
            <option value="CS501">CS501 — Database Mgmt</option>
            <option value="CS504">CS504 — Operating Systems</option>
            <option value="CS301">CS301 — Data Structures</option>
            <option value="IT501">IT501 — Computer Networks</option>
            <option value="EC501">EC501 — Digital Signal Proc.</option>
            <option value="ME302">ME302 — Thermodynamics</option>
          </select>
        </label>
        <label className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-sm text-light-on-surface-variant">Date</span>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="rounded-sm border border-light-outline bg-light-surface px-gutter-sm py-1.5 font-mono text-mono-md text-light-on-surface focus:border-light-secondary focus:ring-1 focus:ring-light-secondary"
          />
        </label>
      </section>

      {/* Summary Cards */}
      <section className="grid grid-cols-2 sm:grid-cols-5 gap-gutter-sm">
        <div className="bg-light-surface border border-light-outline-variant rounded p-gutter-md flex items-center justify-between">
          <span className="font-label text-label-md text-light-on-surface-variant">Total</span>
          <span className="font-headline text-headline-md text-light-on-surface tabular-nums">{countTotal}</span>
        </div>
        <div className="bg-light-surface border border-light-outline-variant rounded p-gutter-md flex items-center justify-between">
          <span className="font-label text-label-md text-on-success-container">Present</span>
          <span className="font-headline text-headline-md text-on-success-container tabular-nums">{countPresent}</span>
        </div>
        <div className="bg-light-surface border border-light-outline-variant rounded p-gutter-md flex items-center justify-between">
          <span className="font-label text-label-md text-danger">Absent</span>
          <span className="font-headline text-headline-md text-danger tabular-nums">{countAbsent}</span>
        </div>
        <div className="bg-light-surface border border-light-outline-variant rounded p-gutter-md flex items-center justify-between">
          <span className="font-label text-label-md text-on-warning-container">Late</span>
          <span className="font-headline text-headline-md text-on-warning-container tabular-nums">{countLate}</span>
        </div>
        <div className="bg-light-surface border border-light-outline-variant rounded p-gutter-md flex items-center justify-between col-span-2 sm:col-span-1">
          <span className="font-label text-label-md text-info">On Duty</span>
          <span className="font-headline text-headline-md text-info tabular-nums">{countOnDuty}</span>
        </div>
      </section>

      {errorMsg && (
        <div className="p-gutter-md rounded bg-danger-container text-on-danger-container font-body text-body-md flex items-center justify-between">
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => void loadSession()}
            className="font-label text-label-md underline"
          >
            Retry
          </button>
        </div>
      )}

      {/* Student Attendance Table Card */}
      <section className="bg-light-surface border border-light-outline-variant rounded shadow-sm overflow-hidden flex flex-col">
        {/* Toolbar */}
        <div className="p-gutter-md border-b border-light-outline-variant flex flex-col lg:flex-row lg:items-center justify-between gap-gutter-md">
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <div className="relative flex items-center w-full sm:w-64">
              <Icon
                name="search"
                size={18}
                className="text-light-on-surface-variant absolute left-3 pointer-events-none"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search roll no. or name..."
                className="w-full rounded-sm border border-light-outline bg-light-surface pl-9 pr-gutter-sm py-1.5 font-body text-body-sm text-light-on-surface focus:border-light-secondary focus:ring-1 focus:ring-light-secondary focus:outline-none"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'ALL' | AttendanceStatus)}
              aria-label="Filter by status"
              className="rounded-sm border border-light-outline bg-light-surface px-gutter-sm py-1.5 font-label text-label-md text-light-on-surface"
            >
              <option value="ALL">All Statuses</option>
              <option value="Present">Present Only</option>
              <option value="Absent">Absent Only</option>
              <option value="Late">Late Only</option>
              <option value="On Duty">On Duty Only</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-gutter-sm">
            <button
              type="button"
              disabled={isLocked || loading}
              onClick={() => markAll('Present')}
              className="px-gutter-sm py-1.5 rounded-sm border border-light-outline bg-light-surface hover:bg-light-surface-container-low disabled:opacity-50 font-label text-label-md text-light-on-surface whitespace-nowrap"
            >
              Mark All Present
            </button>
            <button
              type="button"
              disabled={isLocked || loading}
              onClick={() => markAll('Absent')}
              className="px-gutter-sm py-1.5 rounded-sm border border-light-outline bg-light-surface hover:bg-light-surface-container-low disabled:opacity-50 font-label text-label-md text-light-on-surface whitespace-nowrap"
            >
              Mark All Absent
            </button>
            <button
              type="button"
              disabled={isLocked || loading}
              onClick={resetDraft}
              className="px-gutter-sm py-1.5 rounded-sm border border-light-outline bg-light-surface hover:bg-danger-container disabled:opacity-50 font-label text-label-md text-danger whitespace-nowrap"
            >
              Reset Draft
            </button>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
              <tr>
                <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant w-14">#</th>
                <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant">Roll Number</th>
                <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant">Student Name</th>
                <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant">Attendance Status</th>
                <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant text-right">Mark Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-gutter-md py-gutter-lg text-center font-body text-body-md text-light-on-surface-variant">
                    Loading enrolled students from PostgreSQL...
                  </td>
                </tr>
              ) : filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-gutter-md py-gutter-lg text-center font-body text-body-md text-light-on-surface-variant">
                    No students match your search filter.
                  </td>
                </tr>
              ) : (
                filteredRows.map((s, index) => (
                  <tr key={s.studentId} className="hover:bg-light-surface-container-low">
                    <td className="px-gutter-md py-gutter-sm font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                      {index + 1}
                    </td>
                    <td className="px-gutter-md py-gutter-sm font-mono text-mono-md text-light-on-surface tabular-nums whitespace-nowrap">
                      {s.rollNo}
                    </td>
                    <td className="px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface whitespace-nowrap">
                      {s.fullName}
                    </td>
                    <td className="px-gutter-md py-gutter-sm">
                      <span
                        className={`px-gutter-sm py-gutter-xs rounded-full font-label text-label-sm whitespace-nowrap ${badgeClass(s.status)}`}
                      >
                        {s.status}
                      </span>
                    </td>
                    <td className="px-gutter-md py-gutter-sm text-right">
                      <div className="inline-flex rounded-sm border border-light-outline overflow-hidden">
                        {STATUS_LIST.map((st) => {
                          const short = st === 'On Duty' ? 'OD' : st[0];
                          const active = s.status === st;
                          return (
                            <button
                              key={st}
                              type="button"
                              disabled={isLocked}
                              onClick={() => setStudentStatus(s.studentId, st)}
                              title={st}
                              className={`px-2.5 py-1 font-label text-label-sm border-r last:border-r-0 border-light-outline transition-colors ${
                                active
                                  ? 'bg-light-primary text-light-on-primary'
                                  : 'bg-light-surface text-light-on-surface hover:bg-light-surface-container-low disabled:opacity-50'
                              }`}
                            >
                              {short}
                            </button>
                          );
                        })}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Footer Actions */}
        <div className="px-gutter-lg py-gutter-md bg-light-surface-container-low border-t border-light-outline-variant flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
          <span className="font-body text-body-sm text-light-on-surface-variant">
            {isLocked
              ? `Locked at ${formattedSavedTime} • Modifications require HOD correction approval`
              : `Last saved at ${formattedSavedTime} • Showing ${filteredRows.length} of ${rows.length} enrolled students`}
          </span>
          <div className="flex items-center gap-gutter-sm">
            {isLocked ? (
              <button
                type="button"
                onClick={() => setCorrectionOpen(true)}
                className="px-gutter-md py-gutter-sm rounded-sm bg-light-primary text-light-on-primary hover:bg-light-secondary font-label text-label-lg whitespace-nowrap"
              >
                Request Correction
              </button>
            ) : (
              <>
                <button
                  type="button"
                  disabled={saving || loading}
                  onClick={() => void handleSaveDraft()}
                  className="px-gutter-md py-gutter-sm rounded-sm bg-light-surface border border-light-outline text-light-on-surface hover:bg-light-surface-container disabled:opacity-50 font-label text-label-lg whitespace-nowrap"
                >
                  {saving ? 'Saving...' : 'Save Draft'}
                </button>
                <button
                  type="button"
                  disabled={saving || loading || rows.length === 0}
                  onClick={() => setConfirmOpen(true)}
                  className="px-gutter-md py-gutter-sm rounded-sm bg-light-secondary text-light-on-secondary hover:bg-light-primary disabled:opacity-50 font-label text-label-lg whitespace-nowrap"
                >
                  Submit Attendance
                </button>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Submission Confirmation Modal */}
      <Modal
        open={confirmOpen}
        title="Confirm Attendance Submission"
        subtitle={
          payload
            ? `${payload.session.subjectCode} — ${payload.session.subjectName} • Sem ${payload.session.semester} Sec ${payload.session.section}`
            : ''
        }
        onClose={() => setConfirmOpen(false)}
      >
        <div className="p-gutter-md rounded bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm text-light-on-surface">
          Once submitted, this {sessionType === 'afternoon' ? 'Afternoon' : 'Morning'} session will be{' '}
          <strong>locked</strong> in PostgreSQL ({countPresent} Present, {countAbsent} Absent, {countLate} Late, {countOnDuty} On Duty). Any later changes require HOD correction approval.
        </div>
        <div className="flex justify-end gap-gutter-sm">
          <button
            type="button"
            onClick={() => setConfirmOpen(false)}
            className="px-gutter-md py-gutter-sm rounded-sm border border-light-outline bg-light-surface text-light-on-surface font-label text-label-lg"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleConfirmLock()}
            className="px-gutter-md py-gutter-sm rounded-sm bg-light-secondary text-light-on-secondary hover:bg-light-primary font-label text-label-lg"
          >
            {saving ? 'Locking...' : 'Confirm & Lock'}
          </button>
        </div>
      </Modal>

      {/* Correction Request Modal for Locked Sessions */}
      <Modal
        open={correctionOpen}
        title="Request Attendance Correction"
        subtitle="Submit a locked-session change for HOD approval."
        onClose={() => setCorrectionOpen(false)}
      >
        <form onSubmit={(e) => void handleCorrectionSubmit(e)} className="flex flex-col gap-gutter-md">
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface">Student Roll No.</span>
            <select
              value={corrRoll}
              onChange={(e) => setCorrRoll(e.target.value)}
              className="rounded-sm border border-light-outline bg-light-surface px-gutter-md py-gutter-sm font-mono text-mono-md"
            >
              {rows.map((r) => (
                <option key={r.studentId} value={r.rollNo}>
                  {r.rollNo} — {r.fullName}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface">Requested Status</span>
            <select
              value={corrStatus}
              onChange={(e) => setCorrStatus(e.target.value as AttendanceStatus)}
              className="rounded-sm border border-light-outline bg-light-surface px-gutter-md py-gutter-sm font-body text-body-md"
            >
              {STATUS_LIST.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface">Reason</span>
            <input
              type="text"
              value={corrReason}
              onChange={(e) => setCorrReason(e.target.value)}
              placeholder="e.g. Verified hackathon OD certificate"
              className="rounded-sm border border-light-outline bg-light-surface px-gutter-md py-gutter-sm font-body text-body-md"
            />
          </label>
          <div className="flex justify-end gap-gutter-sm">
            <button
              type="button"
              onClick={() => setCorrectionOpen(false)}
              className="px-gutter-md py-gutter-sm rounded-sm border border-light-outline bg-light-surface text-light-on-surface font-label text-label-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-gutter-md py-gutter-sm rounded-sm bg-light-secondary text-light-on-secondary hover:bg-light-primary font-label text-label-lg"
            >
              Submit Request
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
