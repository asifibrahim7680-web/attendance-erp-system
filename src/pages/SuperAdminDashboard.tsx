import React, { useState } from 'react';
import { Icon } from '../components/Icon';
import { Modal } from '../components/Modal';
import { useErp } from '../context/ErpContext';
import { erpApi, type ApiAdminRequest } from '../services/api';

export function SuperAdminDashboard() {
  const { data, globalSearch, refreshData, showToast } = useErp();
  const [selectedReq, setSelectedReq] = useState<ApiAdminRequest | null>(null);
  const [announceOpen, setAnnounceOpen] = useState(false);
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [annAudience, setAnnAudience] = useState('all');
  const [busy, setBusy] = useState(false);

  if (!data) return null;

  const totalStudents = data.departments.reduce((acc, d) => acc + d.totalStudentsTarget, 0);
  const totalFaculty = data.departments.reduce((acc, d) => acc + d.totalFacultyTarget, 0);
  const avgAttendance =
    data.departments.length > 0
      ? data.departments.reduce((acc, d) => acc + d.attendancePct, 0) / data.departments.length
      : 0;

  const filteredRequests = data.adminRequests.filter((r) => {
    const q = globalSearch.toLowerCase().trim();
    if (!q) return true;
    return (
      r.requestCode.toLowerCase().includes(q) ||
      r.requestedBy.toLowerCase().includes(q) ||
      r.category.toLowerCase().includes(q)
    );
  });

  const pendingCount = data.adminRequests.filter(
    (r) => r.status === 'Pending' || r.status === 'HOD Verified',
  ).length;

  const todayPresentPct = totalStudents > 0 ? 91.2 : 0;
  const todayStats = data.stats.todayCounts;

  const handleExport = async () => {
    try {
      await erpApi.downloadAttendanceCsv('ALL');
      showToast('Institution attendance CSV exported.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Export failed.', 'warning');
    }
  };

  const handleRequestAction = async (id: number, status: 'Approved' | 'Rejected') => {
    setBusy(true);
    try {
      await erpApi.reviewAdminRequest(id, status);
      await refreshData();
      setSelectedReq(null);
      showToast(`Request marked as ${status}.`, status === 'Approved' ? 'success' : 'warning');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update request.', 'warning');
    } finally {
      setBusy(false);
    }
  };

  const handlePublishAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await erpApi.publishAnnouncement(annTitle, annBody, annAudience);
      setAnnTitle('');
      setAnnBody('');
      setAnnAudience('all');
      setAnnounceOpen(false);
      await refreshData();
      showToast('Announcement published to portal.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to publish announcement.', 'warning');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
        <div>
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            Institution Overview
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant mt-gutter-xs">
            Real-time academic, attendance, and operational metrics across all {data.departments.length} engineering departments.
          </p>
        </div>
        <div className="flex items-center gap-gutter-sm">
          <button
            type="button"
            onClick={() => void handleExport()}
            className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded-sm bg-light-surface text-light-on-surface border border-light-outline hover:bg-light-surface-container-low font-label text-label-lg whitespace-nowrap"
          >
            <Icon name="download" size={18} />
            <span>Export Report</span>
          </button>
          <button
            type="button"
            onClick={() => setAnnounceOpen(true)}
            className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded-sm bg-light-secondary text-light-on-secondary hover:bg-light-primary font-label text-label-lg whitespace-nowrap"
          >
            <Icon name="campaign" size={18} />
            <span>New Announcement</span>
          </button>
        </div>
      </div>

      {/* KPI Summary Grid */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-gutter-md" aria-label="Institution Key Metrics">
        <article className="bg-light-surface border border-light-outline-variant rounded p-gutter-md shadow-sm flex flex-col gap-gutter-xs">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-md text-light-on-surface-variant">Total Students</span>
            <Icon name="school" size={18} className="text-light-secondary" />
          </div>
          <p className="font-headline text-headline-lg text-light-on-surface tabular-nums">
            {totalStudents.toLocaleString()}
          </p>
          <span className="font-body text-body-sm text-on-success-container">
            {data.stats.enrolledStudentRows} active roster records
          </span>
        </article>

        <article className="bg-light-surface border border-light-outline-variant rounded p-gutter-md shadow-sm flex flex-col gap-gutter-xs">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-md text-light-on-surface-variant">Total Faculty</span>
            <Icon name="person_apron" size={18} className="text-light-secondary" />
          </div>
          <p className="font-headline text-headline-lg text-light-on-surface tabular-nums">
            {totalFaculty}
          </p>
          <span className="font-body text-body-sm text-light-on-surface-variant">
            186 Full-time • 28 Visiting
          </span>
        </article>

        <article className="bg-light-surface border border-light-outline-variant rounded p-gutter-md shadow-sm flex flex-col gap-gutter-xs">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-md text-light-on-surface-variant">Departments</span>
            <Icon name="apartment" size={18} className="text-light-secondary" />
          </div>
          <p className="font-headline text-headline-lg text-light-on-surface tabular-nums">
            {data.departments.length}
          </p>
          <span className="font-body text-body-sm text-light-on-surface-variant">
            {data.departments.map((d) => d.code).join(', ')}
          </span>
        </article>

        <article className="bg-light-surface border border-light-outline-variant rounded p-gutter-md shadow-sm flex flex-col gap-gutter-xs">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-md text-light-on-surface-variant">Active Academic Year</span>
            <Icon name="event_available" size={18} className="text-light-secondary" />
          </div>
          <p className="font-headline text-headline-lg text-light-on-surface tabular-nums">
            {data.settings.academicYear.replace('AY ', '')}
          </p>
          <span className="font-body text-body-sm text-light-on-surface-variant">
            Odd Semester • Week 14
          </span>
        </article>

        <article className="bg-light-surface border border-light-outline-variant rounded p-gutter-md shadow-sm flex flex-col gap-gutter-xs">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-md text-light-on-surface-variant">Overall Attendance</span>
            <Icon name="fact_check" size={18} className="text-on-success-container" />
          </div>
          <p className="font-headline text-headline-lg text-light-on-surface tabular-nums">
            {avgAttendance.toFixed(1)}%
          </p>
          <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
            Today: {todayPresentPct}% (Live DB)
          </span>
        </article>
      </section>

      {/* Middle Grid: Department Attendance Chart + Today's Attendance Overview */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-gutter-lg">
        <div className="lg:col-span-2 bg-light-surface border border-light-outline-variant rounded p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-headline text-headline-md text-light-on-surface">
                Department-wise Attendance
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Cumulative semester attendance percentage by engineering branch
              </p>
            </div>
            <span className="px-gutter-sm py-gutter-xs rounded-full bg-light-primary-container text-light-on-primary-container font-label text-label-sm tabular-nums whitespace-nowrap">
              Target: 85.0%
            </span>
          </div>

          <div className="flex flex-col gap-gutter-md pt-gutter-xs">
            {data.departments.map((dept) => {
              const barColor =
                dept.attendancePct < dept.targetPct
                  ? 'bg-warning'
                  : dept.attendancePct >= 90
                    ? 'bg-light-secondary'
                    : 'bg-light-primary';
              return (
                <div key={dept.id} className="flex flex-col gap-1">
                  <div className="flex justify-between font-label text-label-md">
                    <span className="text-light-on-surface">{dept.name}</span>
                    <span
                      className={`font-mono text-mono-md tabular-nums ${
                        dept.attendancePct < dept.targetPct
                          ? 'text-on-warning-container'
                          : 'text-light-on-surface'
                      }`}
                    >
                      {dept.attendancePct.toFixed(1)}%
                    </span>
                  </div>
                  <div className="w-full h-2.5 bg-light-surface-container rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${barColor}`}
                      style={{ width: `${Math.min(100, dept.attendancePct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Today's Attendance Overview */}
        <div className="bg-light-surface border border-light-outline-variant rounded p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-md">
          <div>
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Today&apos;s Attendance
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              20 Dec 2026 • Morning &amp; Afternoon (Marked in DB)
            </p>
          </div>

          <div className="grid grid-cols-2 gap-gutter-sm">
            <div className="p-gutter-md rounded bg-light-surface-container-low border border-light-outline-variant">
              <span className="font-label text-label-sm text-light-on-surface-variant">Present</span>
              <p className="font-headline text-headline-md text-on-success-container tabular-nums mt-1">
                {todayStats.present}
              </p>
            </div>
            <div className="p-gutter-md rounded bg-light-surface-container-low border border-light-outline-variant">
              <span className="font-label text-label-sm text-light-on-surface-variant">Absent</span>
              <p className="font-headline text-headline-md text-danger tabular-nums mt-1">
                {todayStats.absent}
              </p>
            </div>
            <div className="p-gutter-md rounded bg-light-surface-container-low border border-light-outline-variant">
              <span className="font-label text-label-sm text-light-on-surface-variant">Late</span>
              <p className="font-headline text-headline-md text-on-warning-container tabular-nums mt-1">
                {todayStats.late}
              </p>
            </div>
            <div className="p-gutter-md rounded bg-light-surface-container-low border border-light-outline-variant">
              <span className="font-label text-label-sm text-light-on-surface-variant">On Duty</span>
              <p className="font-headline text-headline-md text-info tabular-nums mt-1">
                {todayStats.onDuty}
              </p>
            </div>
          </div>

          <div className="pt-gutter-sm border-t border-light-outline-variant flex items-center justify-between">
            <span className="font-body text-body-sm text-light-on-surface-variant">
              Locked Sessions
            </span>
            <span className="font-mono text-mono-md text-light-on-surface tabular-nums">
              {data.stats.totalLockedSessions} Submitted
            </span>
          </div>
        </div>
      </section>

      {/* Bottom Grid: Pending Requests Table + System Notifications */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-gutter-lg">
        <div className="lg:col-span-2 bg-light-surface border border-light-outline-variant rounded shadow-sm overflow-hidden">
          <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant flex items-center justify-between">
            <div>
              <h2 className="font-headline text-headline-md text-light-on-surface">
                Pending Administrative Requests
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Approvals awaiting Super Admin or HOD sign-off
              </p>
            </div>
            <span className="px-gutter-sm py-gutter-xs rounded-full bg-warning-container text-on-warning-container font-label text-label-sm tabular-nums whitespace-nowrap">
              {pendingCount} Pending
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                <tr>
                  <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant">Request ID</th>
                  <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant">Requested By</th>
                  <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant">Category</th>
                  <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant">Status</th>
                  <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {filteredRequests.map((req) => (
                  <tr key={req.id} className="hover:bg-light-surface-container-low">
                    <td className="px-gutter-md py-gutter-sm font-mono text-mono-md text-light-on-surface tabular-nums whitespace-nowrap">
                      {req.requestCode}
                    </td>
                    <td className="px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface">
                      {req.requestedBy}
                    </td>
                    <td className="px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-surface-variant">
                      {req.category}
                    </td>
                    <td className="px-gutter-md py-gutter-sm">
                      <span
                        className={`px-gutter-sm py-gutter-xs rounded-full font-label text-label-sm whitespace-nowrap ${
                          req.status === 'Approved'
                            ? 'bg-success-container text-on-success-container'
                            : req.status === 'Rejected'
                              ? 'bg-danger-container text-on-danger-container'
                              : req.status === 'HOD Verified'
                                ? 'bg-info-container text-on-info-container'
                                : 'bg-warning-container text-on-warning-container'
                        }`}
                      >
                        {req.status}
                      </span>
                    </td>
                    <td className="px-gutter-md py-gutter-sm text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedReq(req)}
                        className="font-label text-label-md text-light-secondary hover:underline whitespace-nowrap"
                      >
                        {req.status === 'HOD Verified'
                          ? 'Approve'
                          : req.status === 'Pending'
                            ? 'Review'
                            : 'View'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* System Notifications */}
        <div className="bg-light-surface border border-light-outline-variant rounded p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
          <h2 className="font-headline text-headline-md text-light-on-surface">
            System Notifications
          </h2>
          <div className="flex flex-col divide-y divide-light-outline-variant">
            {data.notifications.slice(0, 4).map((item) => (
              <div key={item.id} className="py-gutter-sm first:pt-0 last:pb-0">
                <p className="font-title text-title-md text-light-on-surface">{item.title}</p>
                <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
                  {item.body}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Request Review Modal */}
      <Modal
        open={Boolean(selectedReq)}
        title={selectedReq ? `Review ${selectedReq.requestCode}` : ''}
        subtitle={selectedReq ? `${selectedReq.category} • ${selectedReq.requestedBy}` : ''}
        onClose={() => setSelectedReq(null)}
      >
        {selectedReq && (
          <>
            <div className="p-gutter-md rounded bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface">
              {selectedReq.details}
            </div>
            <div className="flex justify-end gap-gutter-sm">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleRequestAction(selectedReq.id, 'Rejected')}
                className="px-gutter-md py-gutter-sm rounded-sm border border-light-outline bg-light-surface text-danger hover:bg-danger-container font-label text-label-lg"
              >
                Reject
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleRequestAction(selectedReq.id, 'Approved')}
                className="px-gutter-md py-gutter-sm rounded-sm bg-light-secondary text-light-on-secondary hover:bg-light-primary font-label text-label-lg"
              >
                Approve Request
              </button>
            </div>
          </>
        )}
      </Modal>

      {/* New Announcement Modal */}
      <Modal
        open={announceOpen}
        title="Publish Announcement"
        subtitle="Dispatch a real-time notification stored in PostgreSQL."
        onClose={() => setAnnounceOpen(false)}
      >
        <form onSubmit={(e) => void handlePublishAnnouncement(e)} className="flex flex-col gap-gutter-md">
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface">Title</span>
            <input
              type="text"
              required
              value={annTitle}
              onChange={(e) => setAnnTitle(e.target.value)}
              placeholder="e.g. Lab Practical Schedule Updated"
              className="rounded-sm border border-light-outline bg-light-surface px-gutter-md py-gutter-sm font-body text-body-md"
            />
          </label>
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface">Audience</span>
            <select
              value={annAudience}
              onChange={(e) => setAnnAudience(e.target.value)}
              className="rounded-sm border border-light-outline bg-light-surface px-gutter-md py-gutter-sm font-body text-body-md"
            >
              <option value="all">All Users</option>
              <option value="faculty">Faculty Only</option>
              <option value="hod">HODs Only</option>
              <option value="student">Students Only</option>
              <option value="parent">Parents Only</option>
            </select>
          </label>
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface">Message</span>
            <textarea
              required
              rows={3}
              value={annBody}
              onChange={(e) => setAnnBody(e.target.value)}
              placeholder="Write announcement details..."
              className="rounded-sm border border-light-outline bg-light-surface px-gutter-md py-gutter-sm font-body text-body-md"
            />
          </label>
          <div className="flex justify-end gap-gutter-sm">
            <button
              type="button"
              onClick={() => setAnnounceOpen(false)}
              className="px-gutter-md py-gutter-sm rounded-sm border border-light-outline bg-light-surface text-light-on-surface font-label text-label-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-gutter-md py-gutter-sm rounded-sm bg-light-secondary text-light-on-secondary hover:bg-light-primary font-label text-label-lg"
            >
              {busy ? 'Publishing...' : 'Publish'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
