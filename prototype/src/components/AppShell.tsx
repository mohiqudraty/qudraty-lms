import React, { useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import {
  BookOpen,
  Building2,
  Calendar,
  CheckSquare,
  Compass,
  CreditCard,
  FileText,
  GraduationCap,
  LayoutDashboard,
  ListChecks,
  Menu,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { usePrototype } from '../context/PrototypeContext';

type PortalKey = 'public' | 'student' | 'instructor' | 'academy' | 'admin';

const PORTAL_NAV: Record<PortalKey, { label: string; to: string; icon: React.ReactNode }[]> = {
  public: [
    { label: 'Landing Page', to: '/', icon: <Compass className="h-4 w-4" /> },
    { label: 'Course Discovery', to: '/discover', icon: <BookOpen className="h-4 w-4" /> },
    { label: 'Instructor Profile', to: '/instructors/inst-tariq', icon: <GraduationCap className="h-4 w-4" /> },
    { label: 'Academy Profile', to: '/academies/ws-apex-academy', icon: <Building2 className="h-4 w-4" /> },
    { label: 'Login', to: '/auth/login', icon: <Users className="h-4 w-4" /> },
    { label: 'Register', to: '/auth/register', icon: <Users className="h-4 w-4" /> },
  ],
  student: [
    { label: 'Dashboard', to: '/student', icon: <LayoutDashboard className="h-4 w-4" /> },
    { label: 'Enrolled Courses', to: '/student/courses', icon: <BookOpen className="h-4 w-4" /> },
    { label: 'Learning Page', to: '/student/learn/course-english-speaking', icon: <GraduationCap className="h-4 w-4" /> },
    { label: 'Class Schedule', to: '/student/schedule', icon: <Calendar className="h-4 w-4" /> },
    { label: 'Assignments', to: '/student/assignments', icon: <FileText className="h-4 w-4" /> },
    { label: 'Progress & Certificates', to: '/student/progress', icon: <CheckSquare className="h-4 w-4" /> },
  ],
  instructor: [
    { label: 'Dashboard', to: '/instructor', icon: <LayoutDashboard className="h-4 w-4" /> },
    { label: 'Course List', to: '/instructor/courses', icon: <BookOpen className="h-4 w-4" /> },
    { label: 'Create Course', to: '/instructor/courses/new', icon: <FileText className="h-4 w-4" /> },
    { label: 'Curriculum Builder', to: '/instructor/courses/course-english-speaking/curriculum', icon: <ListChecks className="h-4 w-4" /> },
    { label: 'Offerings & Capacity', to: '/instructor/courses/course-english-speaking/offerings', icon: <Users className="h-4 w-4" /> },
    { label: 'Scheduling & 1-on-1', to: '/instructor/scheduling', icon: <Calendar className="h-4 w-4" /> },
    { label: 'Student Management', to: '/instructor/students', icon: <GraduationCap className="h-4 w-4" /> },
  ],
  academy: [
    { label: 'Academy Dashboard', to: '/academy', icon: <LayoutDashboard className="h-4 w-4" /> },
    { label: 'Team & Permissions', to: '/academy/team', icon: <ShieldCheck className="h-4 w-4" /> },
    { label: 'Instructors', to: '/academy/instructors', icon: <Users className="h-4 w-4" /> },
    { label: 'Academy Courses', to: '/academy/courses', icon: <BookOpen className="h-4 w-4" /> },
    { label: 'Reports', to: '/academy/reports', icon: <FileText className="h-4 w-4" /> },
  ],
  admin: [
    { label: 'Platform Dashboard', to: '/admin', icon: <LayoutDashboard className="h-4 w-4" /> },
    { label: 'Instructor & Academy Review', to: '/admin/instructors', icon: <Users className="h-4 w-4" /> },
    { label: 'Course Moderation', to: '/admin/moderation', icon: <ShieldCheck className="h-4 w-4" /> },
    { label: 'Payment & Commissions', to: '/admin/payments', icon: <CreditCard className="h-4 w-4" /> },
  ],
};

const SCENARIOS = [
  { id: 1, label: '1. Visitor discovers a course & views details', to: '/discover' },
  { id: 2, label: '2. Student navigates to an enrolled course', to: '/student/courses' },
  { id: 3, label: '3. Instructor creates a course', to: '/instructor/courses/new' },
  { id: 4, label: '4. Instructor creates an 8-person group offering', to: '/instructor/courses/course-english-speaking/offerings' },
  { id: 5, label: '5. Instructor creates a 50-person group offering', to: '/instructor/courses/course-english-speaking/offerings' },
  { id: 6, label: '6. Instructor configures 1-on-1 availability', to: '/instructor/scheduling' },
  { id: 7, label: '7. Academy owner adds an instructor', to: '/academy/instructors' },
  { id: 8, label: '8. Admin reviews a submitted course', to: '/admin/moderation' },
];

function detectPortal(pathname: string): PortalKey {
  if (pathname.startsWith('/student')) return 'student';
  if (pathname.startsWith('/instructor')) return 'instructor';
  if (pathname.startsWith('/academy')) return 'academy';
  if (pathname.startsWith('/admin')) return 'admin';
  return 'public';
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { pathname } = useLocation();
  const { toastMessage } = usePrototype();
  const activePortal = detectPortal(pathname);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scenariosOpen, setScenariosOpen] = useState(false);

  const portalTabs: { key: PortalKey; label: string; to: string }[] = [
    { key: 'public', label: 'Public Site', to: '/' },
    { key: 'student', label: 'Student Portal', to: '/student' },
    { key: 'instructor', label: 'Instructor Portal', to: '/instructor' },
    { key: 'academy', label: 'Academy Portal', to: '/academy' },
    { key: 'admin', label: 'Admin Portal', to: '/admin' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-stone-50 text-stone-900">
      {/* Global Low-Fidelity Prototype Switcher */}
      <header className="sticky top-0 z-30 border-b-2 border-stone-900 bg-stone-900 text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-3 py-2 sm:px-6">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="rounded border border-stone-600 p-1 text-stone-200 hover:bg-stone-800 lg:hidden"
              aria-label="Toggle navigation"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
            <Link to="/" className="text-sm font-bold tracking-tight">
              QUDRATY LMS
            </Link>
            <span className="rounded border border-stone-500 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-stone-200">
              Lo-Fi Prototype · Mock Data
            </span>
          </div>

          <nav className="flex flex-wrap items-center gap-1" aria-label="Portal switcher">
            {portalTabs.map((tab) => (
              <Link
                key={tab.key}
                to={tab.to}
                onClick={() => setMobileMenuOpen(false)}
                className={`rounded px-2.5 py-1 text-xs font-medium transition ${
                  activePortal === tab.key
                    ? 'bg-white text-stone-900'
                    : 'text-stone-300 hover:bg-stone-800 hover:text-white'
                }`}
              >
                {tab.label}
              </Link>
            ))}
            <button
              type="button"
              onClick={() => setScenariosOpen((v) => !v)}
              className="ml-1 rounded border border-stone-500 px-2.5 py-1 text-xs font-medium text-stone-100 hover:bg-stone-800"
            >
              8 Scenarios {scenariosOpen ? '▲' : '▼'}
            </button>
          </nav>
        </div>

        {scenariosOpen && (
          <div className="border-t border-stone-700 bg-stone-800 px-4 py-3">
            <div className="mx-auto grid max-w-7xl gap-1.5 sm:grid-cols-2 lg:grid-cols-4">
              {SCENARIOS.map((sc) => (
                <Link
                  key={sc.id}
                  to={sc.to}
                  onClick={() => setScenariosOpen(false)}
                  className="rounded border border-stone-600 bg-stone-900 px-2.5 py-1.5 text-xs text-stone-200 hover:border-white hover:text-white"
                >
                  {sc.label}
                </Link>
              ))}
            </div>
          </div>
        )}
      </header>

      {/* Main Layout */}
      <div className="mx-auto flex w-full max-w-7xl flex-1">
        {/* Sidebar */}
        <aside
          className={`${
            mobileMenuOpen ? 'block' : 'hidden'
          } fixed inset-y-12 left-0 z-20 w-64 border-r border-stone-300 bg-white p-4 lg:static lg:block lg:shrink-0`}
        >
          <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-stone-500">
            {activePortal} Navigation
          </p>
          <ul className="space-y-1">
            {PORTAL_NAV[activePortal].map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.to === '/' || item.to === `/${activePortal}`}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-2 rounded border px-3 py-2 text-sm font-medium transition ${
                      isActive
                        ? 'border-stone-900 bg-stone-900 text-white'
                        : 'border-transparent text-stone-700 hover:border-stone-300 hover:bg-stone-100'
                    }`
                  }
                >
                  {item.icon}
                  <span>{item.label}</span>
                </NavLink>
              </li>
            ))}
          </ul>

          <div className="mt-6 rounded border border-dashed border-stone-400 bg-stone-50 p-3 text-xs text-stone-600">
            <p className="font-semibold text-stone-800">Multi-Role Context</p>
            <p className="mt-1">
              In production, one user account switches between Student, Instructor, Academy &amp; Admin contexts via RBAC.
            </p>
          </div>
        </aside>

        {/* Page Content */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>

      {/* Prototype Toast Feedback */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-4 right-4 z-50 rounded border-2 border-stone-900 bg-white px-4 py-2.5 text-sm font-medium text-stone-900 shadow-lg"
        >
          ✓ {toastMessage}
        </div>
      )}
    </div>
  );
}
