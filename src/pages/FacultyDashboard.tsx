import { Icon } from '../components/Icon';
import { useErp } from '../context/ErpContext';

export function FacultyDashboard() {
  const { data, setActiveNav } = useErp();

  if (!data) return null;

  const todaySlots = data.timetable.filter((t) => t.dayOfWeek === 'Sunday');
  const afternoonDone = todaySlots.some(
    (s) => s.sessionType === 'Afternoon' && s.status === 'Submitted',
  );
  const morningCount = todaySlots.filter((s) => s.sessionType === 'Morning').length;
  const morningSubmitted = todaySlots.filter(
    (s) => s.sessionType === 'Morning' && s.status === 'Submitted',
  ).length;

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Welcome & Faculty Profile Strip */}
      <section className="bg-light-surface border border-light-outline-variant rounded p-gutter-lg shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-gutter-md">
        <div className="flex items-center gap-gutter-md">
          <div className="w-14 h-14 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center font-headline text-headline-md shrink-0">
            {data.user.initials}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-gutter-sm">
              <h1 className="font-headline text-headline-lg text-light-on-surface">
                Welcome back, {data.user.fullName}
              </h1>
              <span className="px-gutter-sm py-0.5 rounded-full bg-light-primary-container text-light-on-primary-container font-mono text-mono-sm">
                {data.user.facultyCode ?? 'FAC-CSE-019'}
              </span>
            </div>
            <p className="font-body text-body-md text-light-on-surface-variant mt-gutter-xs">
              {data.user.designation ?? 'Associate Professor'} • Computer Science &amp; Engineering • Today: Sunday, 20 Dec 2026
            </p>
          </div>
        </div>
        <div className="flex items-center gap-gutter-sm">
          <button
            type="button"
            onClick={() => setActiveNav('attendance')}
            className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded-sm bg-light-secondary text-light-on-secondary hover:bg-light-primary font-label text-label-lg whitespace-nowrap"
          >
            <Icon name="fact_check" size={18} />
            <span>{afternoonDone ? 'View Attendance' : 'Mark Afternoon Attendance'}</span>
          </button>
        </div>
      </section>

      {/* Morning / Afternoon & Assigned Summary */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md">
        <article className="bg-light-surface border border-light-outline-variant rounded p-gutter-md shadow-sm flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-light-on-surface-variant">Assigned Subjects</span>
          <p className="font-headline text-headline-lg text-light-on-surface tabular-nums">4</p>
          <span className="font-body text-body-sm text-light-on-surface-variant">
            CS501, CS504, CS301, CS508L
          </span>
        </article>

        <article className="bg-light-surface border border-light-outline-variant rounded p-gutter-md shadow-sm flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-light-on-surface-variant">Morning Attendance</span>
          <p className="font-headline text-headline-lg text-on-success-container tabular-nums">
            Submitted
          </p>
          <span className="font-body text-body-sm text-light-on-surface-variant">
            {morningSubmitted} / {morningCount} Morning Sessions Locked
          </span>
        </article>

        <article className="bg-light-surface border border-light-outline-variant rounded p-gutter-md shadow-sm flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-light-on-surface-variant">Afternoon Attendance</span>
          <p
            className={`font-headline text-headline-lg tabular-nums ${
              afternoonDone ? 'text-on-success-container' : 'text-on-warning-container'
            }`}
          >
            {afternoonDone ? 'Submitted' : 'Pending'}
          </p>
          <span className="font-body text-body-sm text-light-on-surface-variant">
            {afternoonDone ? 'All sessions locked for today' : '1 Session due by 04:30 PM'}
          </span>
        </article>

        <article className="bg-light-surface border border-light-outline-variant rounded p-gutter-md shadow-sm flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-light-on-surface-variant">Assigned Classes</span>
          <p className="font-headline text-headline-lg text-light-on-surface tabular-nums">192</p>
          <span className="font-body text-body-sm text-light-on-surface-variant">
            Students across 3 Sections
          </span>
        </article>
      </section>

      {/* Today's Timetable & Recently Submitted Attendance */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-gutter-lg">
        <div className="lg:col-span-2 bg-light-surface border border-light-outline-variant rounded shadow-sm overflow-hidden">
          <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant flex items-center justify-between">
            <div>
              <h2 className="font-headline text-headline-md text-light-on-surface">
                Today&apos;s Timetable
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Scheduled lectures and lab sessions
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveNav('timetable')}
              className="font-label text-label-md text-light-secondary hover:underline whitespace-nowrap"
            >
              View Full Week
            </button>
          </div>
          <div className="divide-y divide-light-outline-variant">
            {todaySlots.map((slot) => {
              const isPending = slot.status === 'Pending';
              return (
                <div
                  key={slot.id}
                  className={`p-gutter-md flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm ${
                    isPending ? 'bg-light-primary-container/40' : ''
                  }`}
                >
                  <div className="flex items-start gap-gutter-md">
                    <div
                      className={`font-mono text-mono-sm tabular-nums pt-0.5 whitespace-nowrap ${
                        isPending ? 'text-light-primary' : 'text-light-on-surface-variant'
                      }`}
                    >
                      {slot.timeSlot}
                    </div>
                    <div>
                      <p className="font-title text-title-md text-light-on-surface">
                        {slot.subjectCode} — {slot.subjectName}
                      </p>
                      <p className="font-body text-body-sm text-light-on-surface-variant">
                        {slot.departmentCode} • {slot.semester} • {slot.section} • Room {slot.room} • {slot.sessionType}
                      </p>
                    </div>
                  </div>
                  {isPending ? (
                    <button
                      type="button"
                      onClick={() => setActiveNav('attendance')}
                      className="px-gutter-md py-1.5 rounded-sm bg-light-secondary text-light-on-secondary hover:bg-light-primary font-label text-label-md self-start sm:self-center whitespace-nowrap"
                    >
                      Mark Attendance
                    </button>
                  ) : (
                    <span className="px-gutter-sm py-gutter-xs rounded-full bg-success-container text-on-success-container font-label text-label-sm self-start sm:self-center whitespace-nowrap">
                      Submitted
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Recently Submitted Attendance */}
        <div className="bg-light-surface border border-light-outline-variant rounded p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
          <h2 className="font-headline text-headline-md text-light-on-surface">
            Recent Submissions
          </h2>
          <div className="flex flex-col gap-gutter-sm">
            {data.recentSubmissions.length === 0 ? (
              <p className="font-body text-body-sm text-light-on-surface-variant">
                No locked sessions yet.
              </p>
            ) : (
              data.recentSubmissions.slice(0, 4).map((sub) => {
                const pct = sub.total > 0 ? ((sub.present / sub.total) * 100).toFixed(1) : '0.0';
                return (
                  <div
                    key={sub.id}
                    className="p-gutter-md rounded bg-light-surface-container-low border border-light-outline-variant"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-mono-sm text-light-on-surface">
                        {sub.label}
                      </span>
                      <span className="px-gutter-sm py-0.5 rounded-full bg-success-container text-on-success-container font-label text-label-sm">
                        {sub.status}
                      </span>
                    </div>
                    <p className="font-body text-body-sm text-light-on-surface-variant mt-1 tabular-nums">
                      Present: {sub.present} / {sub.total} ({pct}%) • {sub.sessionDate}
                    </p>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
