import { useState } from 'react';
import { Icon } from '../components/Icon';
import { Modal } from '../components/Modal';
import { useErp } from '../context/ErpContext';
import { erpApi, type ApiLowAttendanceStudent } from '../services/api';

export function HodDashboard() {
  const { data, globalSearch, refreshData, showToast } = useErp();
  const [selectedStudent, setSelectedStudent] = useState<ApiLowAttendanceStudent | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  if (!data) return null;

  const cse = data.departments.find((d) => d.code === 'CSE') ?? data.departments[0];
  const pendingCorrections = data.correctionRequests.filter((c) => c.status === 'Pending');

  const lowStudents = data.lowAttendanceStudents.filter((s) => {
    const q = globalSearch.toLowerCase().trim();
    if (!q) return true;
    return s.fullName.toLowerCase().includes(q) || s.rollNo.toLowerCase().includes(q);
  });

  const handleExport = async () => {
    try {
      await erpApi.downloadAttendanceCsv('CSE');
      showToast('CSE department report exported as CSV.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Export failed.', 'warning');
    }
  };

  const handleNotifyParent = async (student: ApiLowAttendanceStudent) => {
    setBusyId(student.id);
    try {
      await erpApi.sendParentAlert(student.id);
      await refreshData();
      showToast(`Parent intimation sent for ${student.fullName} (${student.rollNo}).`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to notify parent.', 'warning');
    } finally {
      setBusyId(null);
    }
  };

  const handleReviewCorrection = async (id: number, status: 'Approved' | 'Rejected') => {
    setBusyId(id);
    try {
      await erpApi.reviewCorrectionRequest(id, status);
      await refreshData();
      showToast(`Correction request ${status.toLowerCase()}.`, status === 'Approved' ? 'success' : 'warning');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to review request.', 'warning');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
        <div>
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            Computer Science &amp; Engineering
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant mt-gutter-xs">
            Department attendance monitoring, faculty activity, and student shortage tracking.
          </p>
        </div>
        <div className="flex items-center gap-gutter-sm">
          <button
            type="button"
            onClick={() => void handleExport()}
            className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded-sm bg-light-surface text-light-on-surface border border-light-outline hover:bg-light-surface-container-low font-label text-label-lg whitespace-nowrap"
          >
            <Icon name="download" size={18} />
            <span>Department Report</span>
          </button>
          <a
            href="#corrections-panel"
            className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded-sm bg-light-secondary text-light-on-secondary hover:bg-light-primary font-label text-label-lg whitespace-nowrap"
          >
            <Icon name="rule" size={18} />
            <span>Review Corrections ({pendingCorrections.length})</span>
          </a>
        </div>
      </div>

      {/* Department Statistics KPIs */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md">
        <article className="bg-light-surface border border-light-outline-variant rounded p-gutter-md shadow-sm flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-light-on-surface-variant">Department Students</span>
          <p className="font-headline text-headline-lg text-light-on-surface tabular-nums">
            {cse?.totalStudentsTarget ?? 720}
          </p>
          <span className="font-body text-body-sm text-light-on-surface-variant">
            {cse?.sections ?? 12} Sections across Sem 1, 3, 5, 7
          </span>
        </article>

        <article className="bg-light-surface border border-light-outline-variant rounded p-gutter-md shadow-sm flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-light-on-surface-variant">Faculty Overview</span>
          <p className="font-headline text-headline-lg text-light-on-surface tabular-nums">
            {cse?.totalFacultyTarget ?? 42}
          </p>
          <span className="font-body text-body-sm text-on-success-container">
            40 On Duty • 2 On Leave
          </span>
        </article>

        <article className="bg-light-surface border border-light-outline-variant rounded p-gutter-md shadow-sm flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-light-on-surface-variant">Dept. Attendance</span>
          <p className="font-headline text-headline-lg text-light-on-surface tabular-nums">
            {(cse?.attendancePct ?? 92.4).toFixed(1)}%
          </p>
          <span className="font-body text-body-sm text-on-success-container">
            +1.8% above college avg
          </span>
        </article>

        <article className="bg-light-surface border border-light-outline-variant rounded p-gutter-md shadow-sm flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-light-on-surface-variant">Low-Attendance Students</span>
          <p className="font-headline text-headline-lg text-danger tabular-nums">
            {data.lowAttendanceStudents.length}
          </p>
          <span className="font-body text-body-sm text-light-on-surface-variant">
            Below {data.settings.attendanceThreshold}% eligibility threshold
          </span>
        </article>
      </section>

      {/* Attendance Monitoring & Correction Requests */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-gutter-lg">
        {/* Low-Attendance Students Table */}
        <div className="lg:col-span-2 bg-light-surface border border-light-outline-variant rounded shadow-sm overflow-hidden">
          <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant flex items-center justify-between">
            <div>
              <h2 className="font-headline text-headline-md text-light-on-surface">
                Low-Attendance Students (&lt; {data.settings.attendanceThreshold}%)
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Students requiring parent intimation or condonation review
              </p>
            </div>
            <span className="px-gutter-sm py-gutter-xs rounded-full bg-danger-container text-on-danger-container font-label text-label-sm tabular-nums whitespace-nowrap">
              {lowStudents.length} Flagged
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                <tr>
                  <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant">Roll No.</th>
                  <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant">Student Name</th>
                  <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant">Sem / Sec</th>
                  <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant">Attendance</th>
                  <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {lowStudents.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-gutter-md py-gutter-lg text-center font-body text-body-md text-light-on-surface-variant">
                      No students currently below the threshold.
                    </td>
                  </tr>
                ) : (
                  lowStudents.map((stu) => {
                    const alreadyNotified = data.notifiedStudentIds.includes(stu.id);
                    const critical = stu.attendancePct < 70;
                    return (
                      <tr key={stu.id} className="hover:bg-light-surface-container-low">
                        <td className="px-gutter-md py-gutter-sm font-mono text-mono-md text-light-on-surface tabular-nums whitespace-nowrap">
                          {stu.rollNo}
                        </td>
                        <td className="px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface">
                          {stu.fullName}
                        </td>
                        <td className="px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-surface-variant whitespace-nowrap">
                          Sem {stu.semester} • Sec {stu.section}
                        </td>
                        <td className="px-gutter-md py-gutter-sm">
                          <span
                            className={`px-gutter-sm py-gutter-xs rounded-full font-mono text-mono-sm tabular-nums ${
                              critical
                                ? 'bg-danger-container text-on-danger-container'
                                : 'bg-warning-container text-on-warning-container'
                            }`}
                          >
                            {stu.attendancePct.toFixed(1)}%
                          </span>
                        </td>
                        <td className="px-gutter-md py-gutter-sm text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-gutter-sm">
                            <button
                              type="button"
                              onClick={() => setSelectedStudent(stu)}
                              className="font-label text-label-md text-light-on-surface-variant hover:text-light-on-surface hover:underline"
                            >
                              View Log
                            </button>
                            <button
                              type="button"
                              disabled={busyId === stu.id}
                              onClick={() => void handleNotifyParent(stu)}
                              className={`font-label text-label-md hover:underline ${
                                alreadyNotified ? 'text-on-success-container' : 'text-light-secondary'
                              }`}
                            >
                              {alreadyNotified ? 'Notified' : 'Notify Parent'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Correction Requests */}
        <div
          id="corrections-panel"
          className="bg-light-surface border border-light-outline-variant rounded p-gutter-lg shadow-sm flex flex-col gap-gutter-md"
        >
          <h2 className="font-headline text-headline-md text-light-on-surface">
            Correction Requests
          </h2>
          <div className="flex flex-col gap-gutter-sm">
            {data.correctionRequests.length === 0 ? (
              <p className="font-body text-body-sm text-light-on-surface-variant">
                No correction requests queued.
              </p>
            ) : (
              data.correctionRequests.map((req) => (
                <div
                  key={req.id}
                  className="p-gutter-md rounded bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-gutter-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-title text-title-md text-light-on-surface">
                      {req.facultyName}
                    </span>
                    <span
                      className={`px-gutter-sm py-0.5 rounded-full font-label text-label-sm whitespace-nowrap ${
                        req.status === 'Pending'
                          ? 'bg-warning-container text-on-warning-container'
                          : req.status === 'Rejected'
                            ? 'bg-danger-container text-on-danger-container'
                            : 'bg-success-container text-on-success-container'
                      }`}
                    >
                      {req.status}
                    </span>
                  </div>
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    {req.summary}
                  </p>
                  {req.status === 'Pending' && (
                    <div className="flex gap-gutter-sm pt-gutter-xs">
                      <button
                        type="button"
                        disabled={busyId === req.id}
                        onClick={() => void handleReviewCorrection(req.id, 'Approved')}
                        className="px-gutter-sm py-1 rounded-sm bg-light-secondary text-light-on-secondary hover:bg-light-primary font-label text-label-sm"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        disabled={busyId === req.id}
                        onClick={() => void handleReviewCorrection(req.id, 'Rejected')}
                        className="px-gutter-sm py-1 rounded-sm border border-light-outline bg-light-surface text-light-on-surface hover:bg-danger-container font-label text-label-sm"
                      >
                        Reject
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      <Modal
        open={Boolean(selectedStudent)}
        title={selectedStudent ? `${selectedStudent.fullName} (${selectedStudent.rollNo})` : ''}
        subtitle={
          selectedStudent
            ? `${selectedStudent.departmentCode} • Sem ${selectedStudent.semester} Sec ${selectedStudent.section}`
            : ''
        }
        onClose={() => setSelectedStudent(null)}
      >
        {selectedStudent && (
          <div className="flex flex-col gap-gutter-md">
            <div className="grid grid-cols-2 gap-gutter-sm">
              <div className="p-gutter-md rounded bg-light-surface-container-low border border-light-outline-variant">
                <p className="font-label text-label-sm text-light-on-surface-variant">Cumulative Attendance</p>
                <p className="font-headline text-headline-md text-danger tabular-nums mt-1">
                  {selectedStudent.attendancePct.toFixed(1)}%
                </p>
              </div>
              <div className="p-gutter-md rounded bg-light-surface-container-low border border-light-outline-variant">
                <p className="font-label text-label-sm text-light-on-surface-variant">Guardian Contact</p>
                <p className="font-title text-title-md text-light-on-surface mt-1">
                  {selectedStudent.parentName}
                </p>
                <p className="font-body text-body-sm text-light-on-surface-variant truncate">
                  {selectedStudent.parentEmail}
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-gutter-sm">
              <button
                type="button"
                onClick={() => setSelectedStudent(null)}
                className="px-gutter-md py-gutter-sm rounded-sm border border-light-outline bg-light-surface text-light-on-surface font-label text-label-lg"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  void handleNotifyParent(selectedStudent);
                  setSelectedStudent(null);
                }}
                className="px-gutter-md py-gutter-sm rounded-sm bg-light-secondary text-light-on-secondary hover:bg-light-primary font-label text-label-lg"
              >
                Dispatch Parent Alert
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
