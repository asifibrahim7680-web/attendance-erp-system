import { Icon } from '../components/Icon';
import { useErp } from '../context/ErpContext';

export function StudentParentDashboard({ mode }: { mode: 'student' | 'parent' }) {
  const { data, setActiveNav } = useErp();
  if (!data) return null;

  const upcomingExams = data.exams.filter((e) => e.status === 'Scheduled').slice(0, 3);
  const myFees = data.fees.slice(0, 3);

  return (
    <div className="flex flex-col gap-gutter-lg">
      <section className="bg-light-surface border border-light-outline-variant rounded p-gutter-lg shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-gutter-md">
        <div>
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            {mode === 'parent' ? 'Parent Portal Overview' : `Welcome, ${data.user.fullName}`}
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant mt-gutter-xs">
            {mode === 'parent'
              ? 'Linked student attendance, exam schedule, and fee status.'
              : `${data.user.rollNo ?? '24CS101'} • B.E. Computer Science & Engineering • AY ${data.settings.academicYear}`}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setActiveNav('timetable')}
          className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded-sm bg-light-secondary text-light-on-secondary hover:bg-light-primary font-label text-label-lg whitespace-nowrap"
        >
          <Icon name="calendar_month" size={18} />
          <span>View Timetable</span>
        </button>
      </section>

      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md">
        <article className="bg-light-surface border border-light-outline-variant rounded p-gutter-md shadow-sm flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-light-on-surface-variant">Overall Attendance</span>
          <p className="font-headline text-headline-lg text-on-success-container tabular-nums">94.2%</p>
          <span className="font-body text-body-sm text-light-on-surface-variant">Above 75% requirement</span>
        </article>
        <article className="bg-light-surface border border-light-outline-variant rounded p-gutter-md shadow-sm flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-light-on-surface-variant">Enrolled Courses</span>
          <p className="font-headline text-headline-lg text-light-on-surface tabular-nums">6</p>
          <span className="font-body text-body-sm text-light-on-surface-variant">Odd Semester 2026–27</span>
        </article>
        <article className="bg-light-surface border border-light-outline-variant rounded p-gutter-md shadow-sm flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-light-on-surface-variant">Upcoming Exams</span>
          <p className="font-headline text-headline-lg text-light-on-surface tabular-nums">{upcomingExams.length}</p>
          <span className="font-body text-body-sm text-light-on-surface-variant">Starts 08 Jan 2027</span>
        </article>
        <article className="bg-light-surface border border-light-outline-variant rounded p-gutter-md shadow-sm flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-light-on-surface-variant">Fee Status</span>
          <p className="font-headline text-headline-lg text-on-success-container">
            {myFees[0]?.status ?? 'Paid'}
          </p>
          <span className="font-body text-body-sm text-light-on-surface-variant">Odd Sem 2026–27</span>
        </article>
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-lg">
        <div className="bg-light-surface border border-light-outline-variant rounded shadow-sm overflow-hidden">
          <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant">
            <h2 className="font-headline text-headline-md text-light-on-surface">Upcoming Examinations</h2>
          </div>
          <div className="divide-y divide-light-outline-variant">
            {upcomingExams.map((exam) => (
              <div key={exam.id} className="p-gutter-md flex items-center justify-between gap-gutter-md">
                <div>
                  <p className="font-title text-title-md text-light-on-surface">
                    {exam.subjectCode} — {exam.subjectName}
                  </p>
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    {exam.examDate} • {exam.examTime} • {exam.hall}
                  </p>
                </div>
                <span className="px-gutter-sm py-gutter-xs rounded-full bg-info-container text-on-info-container font-label text-label-sm">
                  {exam.status}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-light-surface border border-light-outline-variant rounded shadow-sm overflow-hidden">
          <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant">
            <h2 className="font-headline text-headline-md text-light-on-surface">Notices &amp; Alerts</h2>
          </div>
          <div className="divide-y divide-light-outline-variant p-gutter-md">
            {data.notifications.slice(0, 4).map((n) => (
              <div key={n.id} className="py-gutter-sm first:pt-0 last:pb-0">
                <p className="font-title text-title-md text-light-on-surface">{n.title}</p>
                <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">{n.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
