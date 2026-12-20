import React, { useState } from 'react';
import { useErp } from '../context/ErpContext';
import { Icon } from './Icon';
import type { NavSection, Role } from '../types';

interface NavItem {
  id: NavSection;
  label: string;
  icon: string;
  showBadge?: boolean;
}

const ADMIN_HOD_NAV: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: 'dashboard' },
  { id: 'students', label: 'Student Management', icon: 'groups' },
  { id: 'faculty', label: 'Faculty Management', icon: 'person_apron' },
  { id: 'departments', label: 'Department Management', icon: 'apartment' },
  { id: 'attendance', label: 'Attendance', icon: 'fact_check' },
  { id: 'academics', label: 'Academic Management', icon: 'menu_book' },
  { id: 'timetable', label: 'Timetable', icon: 'calendar_month' },
  { id: 'examination', label: 'Examination', icon: 'assignment' },
  { id: 'fees', label: 'Fees Management', icon: 'payments' },
  { id: 'reports', label: 'Reports & Analytics', icon: 'analytics' },
  { id: 'notifications', label: 'Notifications', icon: 'notifications', showBadge: true },
  { id: 'settings', label: 'Settings', icon: 'settings' },
];

const FACULTY_NAV: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: 'dashboard' },
  { id: 'students', label: 'Student Management', icon: 'groups' },
  { id: 'attendance', label: 'Attendance', icon: 'fact_check' },
  { id: 'timetable', label: 'Timetable', icon: 'calendar_month' },
  { id: 'examination', label: 'Examination', icon: 'assignment' },
  { id: 'reports', label: 'Reports & Analytics', icon: 'analytics' },
  { id: 'notifications', label: 'Notifications', icon: 'notifications', showBadge: true },
  { id: 'settings', label: 'Settings', icon: 'settings' },
];

const STUDENT_PARENT_NAV: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: 'dashboard' },
  { id: 'timetable', label: 'Timetable', icon: 'calendar_month' },
  { id: 'examination', label: 'Examination', icon: 'assignment' },
  { id: 'fees', label: 'Fees Management', icon: 'payments' },
  { id: 'notifications', label: 'Notifications', icon: 'notifications', showBadge: true },
];

const ROLE_LABELS: Record<Role, string> = {
  super_admin: 'Super Admin',
  hod: 'HOD • CSE',
  faculty: 'Faculty • CSE',
  student: 'Student',
  parent: 'Parent',
};

const BREADCRUMB_TITLES: Record<NavSection, string> = {
  dashboard: 'Dashboard',
  students: 'Student Management',
  faculty: 'Faculty Management',
  departments: 'Department Management',
  attendance: 'Attendance Management',
  academics: 'Academic Management',
  timetable: 'Timetable',
  examination: 'Examination',
  fees: 'Fees Management',
  reports: 'Reports & Analytics',
  notifications: 'Notifications',
  settings: 'Settings',
};

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    data,
    activeNav,
    setActiveNav,
    activeViewRole,
    setActiveViewRole,
    academicYear,
    setAcademicYear,
    globalSearch,
    setGlobalSearch,
    handleSignOut,
  } = useErp();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  const user = data?.user;
  const unreadCount = data?.notifications.filter((n) => !n.read).length ?? 0;

  const navItems =
    activeViewRole === 'super_admin' || activeViewRole === 'hod'
      ? ADMIN_HOD_NAV
      : activeViewRole === 'faculty'
        ? FACULTY_NAV
        : STUDENT_PARENT_NAV;

  const breadcrumbPage =
    activeNav === 'dashboard'
      ? activeViewRole === 'super_admin'
        ? 'Super Admin Dashboard'
        : activeViewRole === 'hod'
          ? 'HOD Dashboard'
          : activeViewRole === 'faculty'
            ? 'Faculty Dashboard'
            : activeViewRole === 'student'
              ? 'Student Dashboard'
              : 'Parent Dashboard'
      : BREADCRUMB_TITLES[activeNav];

  const handleNavClick = (id: NavSection) => {
    setActiveNav(id);
    setSidebarOpen(false);
  };

  return (
    <div className="bg-light-background text-light-on-background font-body min-h-screen flex">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 bg-light-primary/40 z-30 lg:hidden"
        />
      )}

      {/* Left Sidebar (260px Navy matching Stitch shell) */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-40 w-[260px] shrink-0 bg-light-primary text-light-on-primary min-h-screen flex flex-col transition-transform duration-surface-enter ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="h-16 px-gutter-md flex items-center justify-between border-b border-light-on-primary/10">
          <div className="flex items-center gap-gutter-sm">
            <div className="w-8 h-8 rounded-sm bg-light-secondary text-light-on-secondary flex items-center justify-center shrink-0">
              <Icon name="school" size={18} />
            </div>
            <div>
              <p className="font-headline text-title-md text-light-on-primary leading-none">
                COLLEGE ERP
              </p>
              <p className="font-label text-label-sm text-light-on-primary/70 mt-0.5">
                SXIET Engineering
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close navigation"
            className="lg:hidden text-light-on-primary/80 hover:text-light-on-primary"
          >
            <Icon name="close" size={20} />
          </button>
        </div>

        <nav
          className="flex-1 px-gutter-sm py-gutter-md flex flex-col gap-gutter-xs overflow-y-auto"
          aria-label="Primary Navigation"
        >
          {navItems.map((item) => {
            const isActive = activeNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`w-full flex items-center justify-between px-gutter-sm py-2 rounded-sm font-label text-label-lg transition-colors duration-state-change text-left whitespace-nowrap ${
                  isActive
                    ? 'bg-light-secondary text-light-on-secondary'
                    : 'text-light-on-primary/80 hover:bg-light-on-primary/10 hover:text-light-on-primary'
                }`}
              >
                <span className="flex items-center gap-gutter-sm min-w-0">
                  <Icon name={item.icon} size={18} />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.showBadge && unreadCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-danger text-on-danger font-label text-label-sm tabular-nums shrink-0">
                    {unreadCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="px-gutter-sm py-gutter-sm border-t border-light-on-primary/10">
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="w-full flex items-center gap-gutter-sm px-gutter-sm py-2 rounded-sm text-light-on-primary/80 hover:bg-light-on-primary/10 hover:text-light-on-primary font-label text-label-lg"
          >
            <Icon name="logout" size={18} />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Navigation */}
        <header className="h-16 bg-light-surface border-b border-light-outline-variant px-gutter-md lg:px-gutter-lg flex items-center justify-between gap-gutter-md sticky top-0 z-20">
          <div className="flex items-center gap-gutter-sm min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden p-1.5 rounded-sm text-light-on-surface hover:bg-light-surface-container-low"
            >
              <Icon name="menu" size={22} />
            </button>
            <nav aria-label="Breadcrumb" className="flex items-center gap-gutter-xs text-body-sm whitespace-nowrap truncate">
              <span className="text-light-on-surface-variant hidden sm:inline">College ERP</span>
              <span className="text-light-on-surface-variant hidden sm:inline">/</span>
              <span className="font-title text-title-md text-light-on-surface truncate">
                {breadcrumbPage}
              </span>
            </nav>
          </div>

          <div className="flex items-center gap-gutter-sm sm:gap-gutter-md shrink-0">
            {activeNav !== 'attendance' && (
              <div className="relative hidden md:flex items-center w-64">
                <Icon
                  name="search"
                  size={18}
                  className="text-light-on-surface-variant absolute left-3 pointer-events-none"
                />
                <input
                  type="search"
                  value={globalSearch}
                  onChange={(e) => setGlobalSearch(e.target.value)}
                  placeholder="Search students, faculty, dept..."
                  className="w-full rounded-sm border border-light-outline bg-light-surface-container-low pl-9 pr-gutter-sm py-1.5 font-body text-body-sm text-light-on-surface focus:bg-light-surface focus:border-light-secondary focus:ring-1 focus:ring-light-secondary focus:outline-none"
                />
              </div>
            )}

            <select
              aria-label="Academic Year"
              value={academicYear}
              onChange={(e) => setAcademicYear(e.target.value)}
              className="hidden sm:block rounded-sm border border-light-outline bg-light-surface px-gutter-sm py-1.5 font-label text-label-md text-light-on-surface focus:border-light-secondary focus:ring-1 focus:ring-light-secondary"
            >
              <option>AY 2026–27</option>
              <option>AY 2025–26</option>
              <option>AY 2024–25</option>
            </select>

            <button
              type="button"
              onClick={() => handleNavClick('notifications')}
              aria-label="Notifications"
              className="relative p-1.5 rounded-sm text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface"
            >
              <Icon name="notifications" size={20} />
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-danger" />
              )}
            </button>

            <div className="relative pl-gutter-sm border-l border-light-outline-variant">
              <button
                type="button"
                onClick={() => setProfileMenuOpen((v) => !v)}
                className="flex items-center gap-gutter-sm rounded-sm hover:bg-light-surface-container-low p-1 -m-1 transition-colors"
              >
                <div className="w-8 h-8 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center font-label text-label-md shrink-0">
                  {user?.initials ?? 'U'}
                </div>
                <div className="hidden xl:block text-left">
                  <p className="font-title text-title-md text-light-on-surface leading-none whitespace-nowrap">
                    {user?.fullName ?? 'Account'}
                  </p>
                  <span
                    className={`inline-block mt-0.5 px-1.5 py-0.5 rounded-sm font-label text-label-sm whitespace-nowrap ${
                      activeViewRole === 'hod'
                        ? 'bg-light-secondary-container text-light-on-secondary-container'
                        : 'bg-light-primary-container text-light-on-primary-container'
                    }`}
                  >
                    {user?.facultyCode && activeViewRole === 'faculty'
                      ? user.facultyCode
                      : ROLE_LABELS[activeViewRole]}
                  </span>
                </div>
              </button>

              {profileMenuOpen && (
                <div
                  className="absolute right-0 mt-2 w-60 bg-light-surface border border-light-outline-variant rounded-md shadow-lg py-gutter-xs z-40"
                  onMouseLeave={() => setProfileMenuOpen(false)}
                >
                  <div className="px-gutter-md py-gutter-sm border-b border-light-outline-variant">
                    <p className="font-title text-title-md text-light-on-surface truncate">
                      {user?.fullName}
                    </p>
                    <p className="font-body text-body-sm text-light-on-surface-variant truncate">
                      {user?.email}
                    </p>
                    <p className="font-label text-label-sm text-light-secondary mt-1">
                      Account Role: {ROLE_LABELS[user?.role ?? 'student']}
                    </p>
                  </div>

                  {/* Only verified Super Admin can preview other role dashboard layouts */}
                  {user?.role === 'super_admin' && (
                    <div className="py-gutter-xs border-b border-light-outline-variant">
                      <p className="px-gutter-md py-1 font-label text-label-sm text-light-on-surface-variant">
                        Preview Role Workspace
                      </p>
                      {(['super_admin', 'hod', 'faculty', 'student', 'parent'] as Role[]).map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => {
                            setActiveViewRole(r);
                            setProfileMenuOpen(false);
                          }}
                          className={`w-full px-gutter-md py-1.5 text-left font-body text-body-sm flex items-center justify-between hover:bg-light-surface-container-low ${
                            activeViewRole === r ? 'text-light-secondary font-medium' : 'text-light-on-surface'
                          }`}
                        >
                          <span>{ROLE_LABELS[r]}</span>
                          {activeViewRole === r && <Icon name="check" size={16} />}
                        </button>
                      ))}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      void handleSignOut();
                    }}
                    className="w-full px-gutter-md py-2 text-left font-label text-label-md text-danger hover:bg-danger-container flex items-center gap-gutter-sm"
                  >
                    <Icon name="logout" size={16} />
                    <span>Sign Out</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 p-gutter-md lg:p-gutter-lg max-w-[1440px] w-full mx-auto flex flex-col gap-gutter-lg">
          {children}
        </main>
      </div>
    </div>
  );
}
