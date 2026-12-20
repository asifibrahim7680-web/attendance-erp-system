import { AppShell } from './components/AppShell';
import { Toast } from './components/Toast';
import { ErpProvider, useErp } from './context/ErpContext';
import { AttendanceManagement } from './pages/AttendanceManagement';
import { FacultyDashboard } from './pages/FacultyDashboard';
import { HodDashboard } from './pages/HodDashboard';
import { LoginPage } from './pages/LoginPage';
import {
  AcademicsModule,
  DepartmentsModule,
  ExaminationModule,
  FacultyModule,
  FeesModule,
  NotificationsModule,
  ReportsModule,
  SettingsModule,
  StudentsModule,
  TimetableModule,
} from './pages/ModulePages';
import { StudentParentDashboard } from './pages/StudentParentDashboard';
import { SuperAdminDashboard } from './pages/SuperAdminDashboard';

function ErpRouter() {
  const {
    authLoading,
    dataLoading,
    error,
    firebaseUser,
    data,
    activeNav,
    activeViewRole,
    toast,
    dismissToast,
    refreshData,
    handleSignOut,
  } = useErp();

  if (authLoading || (firebaseUser && dataLoading && !data)) {
    return (
      <div className="min-h-screen bg-light-background flex items-center justify-center p-gutter-lg">
        <div className="bg-light-surface border border-light-outline-variant rounded-md shadow-sm p-gutter-xl text-center max-w-sm w-full">
          <p className="font-headline text-title-lg text-light-primary">College ERP</p>
          <p className="font-body text-body-md text-light-on-surface-variant mt-2">
            Loading your workspace...
          </p>
        </div>
      </div>
    );
  }

  if (!firebaseUser) {
    return <LoginPage />;
  }

  if (error && !data) {
    return (
      <div className="min-h-screen bg-light-background flex items-center justify-center p-gutter-lg">
        <div className="bg-light-surface border border-light-outline-variant rounded-md shadow-sm p-gutter-xl max-w-md w-full flex flex-col gap-gutter-md">
          <h1 className="font-headline text-headline-md text-light-on-surface">
            Unable to Load Workspace
          </h1>
          <p className="font-body text-body-md text-danger">{error}</p>
          <div className="flex gap-gutter-sm justify-end">
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="px-gutter-md py-gutter-sm rounded-sm border border-light-outline font-label text-label-md"
            >
              Sign Out
            </button>
            <button
              type="button"
              onClick={() => void refreshData()}
              className="px-gutter-md py-gutter-sm rounded-sm bg-light-secondary text-light-on-secondary font-label text-label-md"
            >
              Retry
            </button>
          </div>
        </div>
      </div>
    );
  }

  const renderPage = () => {
    switch (activeNav) {
      case 'dashboard':
        if (activeViewRole === 'super_admin') return <SuperAdminDashboard />;
        if (activeViewRole === 'hod') return <HodDashboard />;
        if (activeViewRole === 'faculty') return <FacultyDashboard />;
        return <StudentParentDashboard mode={activeViewRole === 'parent' ? 'parent' : 'student'} />;
      case 'attendance':
        return <AttendanceManagement />;
      case 'students':
        return <StudentsModule />;
      case 'faculty':
        return <FacultyModule />;
      case 'departments':
        return <DepartmentsModule />;
      case 'academics':
        return <AcademicsModule />;
      case 'timetable':
        return <TimetableModule />;
      case 'examination':
        return <ExaminationModule />;
      case 'fees':
        return <FeesModule />;
      case 'reports':
        return <ReportsModule />;
      case 'notifications':
        return <NotificationsModule />;
      case 'settings':
        return <SettingsModule />;
      default:
        return <SuperAdminDashboard />;
    }
  };

  return (
    <AppShell>
      {renderPage()}
      {toast && <Toast message={toast.message} tone={toast.tone} onDismiss={dismissToast} />}
    </AppShell>
  );
}

export default function App() {
  return (
    <ErpProvider>
      <ErpRouter />
    </ErpProvider>
  );
}
