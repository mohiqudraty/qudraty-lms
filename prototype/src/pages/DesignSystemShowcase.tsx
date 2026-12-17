import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  Globe,
  GraduationCap,
  Layers,
  LayoutDashboard,
  Menu,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';

type ShowcaseTab = 'tokens' | 'marketplace' | 'student' | 'instructor' | 'admin';

const COLOR_TOKENS = [
  { name: 'Brand Primary (Ink Indigo)', token: '--brand-primary', hex: '#1E3A5F', contrast: '11.4:1 AAA' },
  { name: 'Cobalt Action', token: '--brand-accent', hex: '#2563EB', contrast: '5.17:1 AA' },
  { name: 'Primary Ink', token: '--text-primary', hex: '#0F172A', contrast: '17.8:1 AAA' },
  { name: 'Secondary Ink', token: '--text-secondary', hex: '#475569', contrast: '7.58:1 AAA' },
  { name: 'Success (Emerald)', token: '--status-success', hex: '#047857', contrast: '5.48:1 AA' },
  { name: 'Warning (Amber)', token: '--status-warning', hex: '#B45309', contrast: '5.02:1 AA' },
  { name: 'Danger (Crimson)', token: '--status-danger', hex: '#B91C1C', contrast: '6.47:1 AA' },
];

export function DesignSystemShowcase() {
  const [activeTab, setActiveTab] = useState<ShowcaseTab>('tokens');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [selectedOffering, setSelectedOffering] = useState<'g8' | 'g50' | '1on1' | 'self' | 'hybrid'>('g8');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [courseSubTab, setCourseSubTab] = useState<'overview' | 'curriculum' | 'offerings' | 'students'>('offerings');

  const triggerToast = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast((cur) => (cur === message ? null : cur)), 3500);
  };

  const tabs: { id: ShowcaseTab; label: string; icon: React.ReactNode }[] = [
    { id: 'tokens', label: 'Tokens & Components', icon: <Layers className="h-4 w-4" /> },
    { id: 'marketplace', label: 'Marketplace & Course Details', icon: <BookOpen className="h-4 w-4" /> },
    { id: 'student', label: 'Student & Learning', icon: <GraduationCap className="h-4 w-4" /> },
    { id: 'instructor', label: 'Instructor & Academy', icon: <LayoutDashboard className="h-4 w-4" /> },
    { id: 'admin', label: 'Admin & Finance', icon: <CreditCard className="h-4 w-4" /> },
  ];

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      {/* Sticky High-Fidelity Top Header */}
      <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen((v) => !v)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-[#CBD5E1] text-[#0F172A] hover:bg-[#F1F5F9] lg:hidden"
              aria-label="Toggle design system navigation"
            >
              {mobileNavOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#1E3A5F] text-sm font-bold text-white">
                Q
              </div>
              <div>
                <p className="text-sm font-bold leading-none tracking-tight text-[#1E3A5F]">Qudraty LMS</p>
                <p className="text-[11px] font-medium text-[#64748B]">Phase 05 · UI/UX Design System</p>
              </div>
            </div>
          </div>

          <nav className="hidden items-center gap-1 lg:flex" aria-label="Design system sections">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                aria-current={activeTab === tab.id ? 'page' : undefined}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-2 text-xs font-semibold transition ${
                  activeTab === tab.id
                    ? 'bg-[#1E3A5F] text-white shadow-xs'
                    : 'text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A]'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <span className="hidden items-center gap-1 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 font-mono text-[11px] text-[#475569] sm:inline-flex">
              <Globe className="h-3.5 w-3.5 text-[#2563EB]" />
              Asia/Dhaka (UTC+6)
            </span>
            <Link
              to="/"
              className="inline-flex items-center gap-1 rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-[#F1F5F9]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Lo-Fi Prototype</span>
            </Link>
          </div>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileNavOpen && (
          <div className="border-t border-[#E2E8F0] bg-white px-4 py-3 lg:hidden">
            <div className="grid gap-1.5">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab.id);
                    setMobileNavOpen(false);
                  }}
                  className={`flex items-center gap-2 rounded-md px-3 py-2 text-left text-sm font-semibold ${
                    activeTab === tab.id ? 'bg-[#1E3A5F] text-white' : 'text-[#475569] hover:bg-[#F1F5F9]'
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </header>

      {/* Top-Right Toast (Fixes Phase 03 bottom-right overlap) */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed right-4 top-16 z-50 flex items-center gap-2 rounded-lg border border-[#047857]/30 bg-[#ECFDF5] px-4 py-2.5 text-xs font-semibold text-[#047857] shadow-md"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:py-8">
        {/* TAB 1: TOKENS & COMPONENTS */}
        {activeTab === 'tokens' && (
          <div className="space-y-8">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#2563EB]">Foundation Tokens</p>
              <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl">
                Qudraty LMS Design System
              </h1>
              <p className="mt-1 text-sm text-[#475569]">
                Calm, authoritative EdTech SaaS visual language — WCAG 2.1 AA contrast, semantic delivery mode badges, tabular financial figures, and responsive dashboards.
              </p>
            </div>

            {/* Color Palette */}
            <section className="rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-xs">
              <h2 className="text-base font-semibold">Color Palette (WCAG 2.1 AA Verified)</h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {COLOR_TOKENS.map((c) => (
                  <div key={c.token} className="overflow-hidden rounded-lg border border-[#E2E8F0]">
                    <div className="h-14" style={{ backgroundColor: c.hex }} />
                    <div className="p-3">
                      <p className="text-xs font-semibold text-[#0F172A]">{c.name}</p>
                      <div className="mt-1 flex items-center justify-between font-mono text-[11px] text-[#64748B]">
                        <span>{c.hex}</span>
                        <span className="rounded bg-[#F1F5F9] px-1.5 py-0.5 text-[#0F172A]">{c.contrast}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Buttons, Badges & Delivery Modes */}
            <div className="grid gap-6 lg:grid-cols-2">
              <section className="rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-xs">
                <h2 className="text-base font-semibold">Buttons &amp; Interactive Controls</h2>
                <div className="mt-4 flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={() => triggerToast('Primary CTA clicked — top-right toast verified.')}
                    className="rounded-md bg-[#1E3A5F] px-4 py-2 text-sm font-semibold text-white hover:bg-[#162C49] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2"
                  >
                    Primary Action
                  </button>
                  <button
                    type="button"
                    className="rounded-md border border-[#CBD5E1] bg-white px-4 py-2 text-sm font-semibold text-[#0F172A] hover:bg-[#F1F5F9]"
                  >
                    Secondary
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmOpen(true)}
                    className="rounded-md bg-[#B91C1C] px-4 py-2 text-sm font-semibold text-white hover:bg-[#991B1B]"
                  >
                    Destructive Dialog
                  </button>
                  <button
                    type="button"
                    disabled
                    className="rounded-md bg-[#E2E8F0] px-4 py-2 text-sm font-semibold text-[#64748B] cursor-not-allowed"
                  >
                    Disabled
                  </button>
                </div>

                <h3 className="mt-6 text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                  5 Canonical Delivery Mode Badges
                </h3>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  <span className="rounded-full border border-slate-300 bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-800">
                    Self-Paced
                  </span>
                  <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-800">
                    Cohort
                  </span>
                  <span className="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-800">
                    Group Live · Max 8
                  </span>
                  <span className="rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-xs font-semibold text-teal-800">
                    1-on-1 Private
                  </span>
                  <span className="rounded-full border border-violet-200 bg-violet-50 px-2.5 py-0.5 text-xs font-semibold text-violet-800">
                    Hybrid
                  </span>
                </div>
              </section>

              {/* Inputs, Validation & Alerts */}
              <section className="rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-xs">
                <h2 className="text-base font-semibold">Form Inputs, Validation &amp; Alerts</h2>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="cap-ok" className="block text-xs font-semibold text-[#0F172A]">
                      Max Capacity (Valid)
                    </label>
                    <input
                      id="cap-ok"
                      type="number"
                      defaultValue={8}
                      className="mt-1 w-full rounded-md border border-[#CBD5E1] px-3 py-2 font-mono text-sm focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
                    />
                  </div>
                  <div>
                    <label htmlFor="cap-err" className="block text-xs font-semibold text-[#0F172A]">
                      Max Capacity (Error State)
                    </label>
                    <input
                      id="cap-err"
                      type="number"
                      defaultValue={0}
                      aria-invalid="true"
                      className="mt-1 w-full rounded-md border border-[#B91C1C] bg-[#FEF2F2] px-3 py-2 font-mono text-sm text-[#991B1B]"
                    />
                    <p className="mt-1 text-xs font-medium text-[#B91C1C]">Group Live capacity must be at least 2.</p>
                  </div>
                </div>
                <div className="mt-4 space-y-2">
                  <div className="flex items-start gap-2 rounded-lg border-l-4 border-[#B45309] bg-[#FFFBEB] p-3 text-xs text-[#92400E]">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>
                      <strong>Publish Gate (BR-08):</strong> Parent course is <code>IN_REVIEW</code>. You can draft offerings now, and open enrollment once approved.
                    </span>
                  </div>
                  <div className="flex items-center justify-between rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                    <div className="space-y-1.5">
                      <div className="h-3 w-36 animate-pulse rounded bg-[#CBD5E1]" />
                      <div className="h-2.5 w-24 animate-pulse rounded bg-[#E2E8F0]" />
                    </div>
                    <span className="text-[11px] font-medium text-[#64748B]">Loading Skeleton Preview</span>
                  </div>
                </div>
              </section>
            </div>
          </div>
        )}

        {/* TAB 2: HIGH-FI MARKETPLACE & COURSE DETAILS */}
        {activeTab === 'marketplace' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#2563EB]">
                  Language &amp; Communication · Tariq Rahman Studio
                </p>
                <h1 className="mt-1 text-2xl font-bold text-[#0F172A]">English Speaking Masterclass</h1>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#047857]/30 bg-[#ECFDF5] px-3 py-1 text-xs font-semibold text-[#047857]">
                <ShieldCheck className="h-4 w-4" />
                Verified Instructor · 4.9 ★
              </span>
            </div>

            <div className="grid gap-6 lg:grid-cols-3">
              {/* Left: Promo + Shared Curriculum */}
              <div className="space-y-5 lg:col-span-2">
                <div className="flex h-56 items-center justify-center rounded-xl border border-[#E2E8F0] bg-[#0F172A] text-white shadow-xs">
                  <div className="text-center">
                    <p className="text-xs uppercase tracking-widest text-slate-400">Course Preview Video</p>
                    <p className="mt-1 text-base font-semibold">English Speaking Diagnostic &amp; Overview (2:45)</p>
                  </div>
                </div>

                <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-xs">
                  <h2 className="text-base font-semibold">Shared Course Curriculum</h2>
                  <p className="mt-1 text-xs text-[#64748B]">
                    Identical structured syllabus across all 5 offerings — choose your preferred live class size or self-paced track.
                  </p>
                  <div className="mt-4 space-y-3">
                    <div className="rounded-lg border border-[#E2E8F0] p-4">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-semibold">Section 1: Pronunciation &amp; Articulation</h3>
                        <span className="font-mono text-xs text-[#64748B]">3 Lessons · 45m</span>
                      </div>
                      <ul className="mt-3 space-y-2 text-xs text-[#475569]">
                        <li className="flex justify-between">
                          <span>1. Speaking Diagnostic &amp; Fluency Rubric</span>
                          <span className="font-semibold text-[#2563EB]">Free Preview</span>
                        </li>
                        <li className="flex justify-between">
                          <span>2. Workplace Intonation Patterns</span>
                          <span className="font-mono">18m</span>
                        </li>
                      </ul>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right: Sticky Offering Selector + Checkout Hold Preview */}
              <div className="space-y-4">
                <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-md">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-bold">Select Offering</h2>
                    <span className="font-mono text-[11px] text-[#64748B]">UTC+6</span>
                  </div>

                  <div className="mt-3 space-y-2.5">
                    {(
                      [
                        { id: 'g8', badge: 'Group Live · Max 8', title: 'Small Group Intensive', price: '$120', seats: '6 / 8 seats · 2 left', pct: 75, low: true },
                        { id: 'g50', badge: 'Group Live · Max 50', title: 'Large Group Live Batch', price: '$49', seats: '34 / 50 seats', pct: 68, low: false },
                        { id: '1on1', badge: '1-on-1 Private', title: 'Private Coaching Slot', price: '$35', seats: '4 open slots this week', pct: 25, low: false },
                        { id: 'self', badge: 'Self-Paced', title: 'Recorded Track', price: '$29', seats: 'Unlimited · Instant Access', pct: 100, low: false },
                        { id: 'hybrid', badge: 'Hybrid', title: 'Recorded + Weekly Clinic', price: '$79', seats: '14 / 20 seats', pct: 70, low: false },
                      ] as const
                    ).map((item) => {
                      const active = selectedOffering === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setSelectedOffering(item.id)}
                          className={`w-full rounded-lg border p-3 text-left transition ${
                            active
                              ? 'border-2 border-[#2563EB] bg-[#EFF6FF]'
                              : 'border-[#E2E8F0] bg-white hover:border-[#CBD5E1]'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-[#1E3A5F] border border-[#CBD5E1]">
                              {item.badge}
                            </span>
                            <span className="font-mono text-sm font-bold text-[#0F172A]">{item.price}</span>
                          </div>
                          <p className="mt-1.5 text-sm font-semibold">{item.title}</p>
                          <div className="mt-2 h-1.5 w-full rounded-full bg-[#E2E8F0]">
                            <div
                              className={`h-1.5 rounded-full ${item.low ? 'bg-[#B45309]' : 'bg-[#047857]'}`}
                              style={{ width: `${item.pct}%` }}
                            />
                          </div>
                          <p className={`mt-1 font-mono text-[11px] ${item.low ? 'font-semibold text-[#B45309]' : 'text-[#64748B]'}`}>
                            {item.seats}
                          </p>
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-4 flex items-center gap-2 rounded-lg bg-[#FFFBEB] px-3 py-2 text-xs text-[#92400E]">
                    <Clock className="h-4 w-4 shrink-0" />
                    <span>Checkout reserves your seat for 15:00 minutes.</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => triggerToast('Seat hold (15:00) & checkout preview initiated.')}
                    className="mt-3 w-full rounded-md bg-[#1E3A5F] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#162C49]"
                  >
                    Continue to Checkout →
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: STUDENT & LEARNING PORTAL */}
        {activeTab === 'student' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#2563EB]">Student Portal</p>
                <h1 className="mt-1 text-2xl font-bold">Welcome back, Amina</h1>
              </div>
              <button
                type="button"
                onClick={() => triggerToast('Live classroom lobby opens 15m prior to session.')}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#047857] px-4 py-2 text-sm font-semibold text-white hover:bg-[#065F46]"
              >
                <Calendar className="h-4 w-4" />
                Join Live Clinic #4 (In 12m)
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              {[
                { label: 'Active Offerings', value: '2', sub: '1 Small Group · 1 Cohort' },
                { label: 'Average Attendance', value: '98%', sub: 'Meets certificate requirement' },
                { label: 'Verified Certificates', value: '1', sub: 'Code: QDR-2026-88412' },
              ].map((stat) => (
                <div key={stat.label} className="rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-xs">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">{stat.label}</p>
                  <p className="mt-1 font-mono text-2xl font-bold text-[#0F172A]">{stat.value}</p>
                  <p className="mt-1 text-xs text-[#64748B]">{stat.sub}</p>
                </div>
              ))}
            </div>

            <div className="grid gap-6 lg:grid-cols-3">
              <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-xs lg:col-span-2">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold">Learning Workspace — English Speaking Masterclass</h2>
                  <span className="font-mono text-xs font-semibold text-[#047857]">83% Complete</span>
                </div>
                <div className="mt-3 flex h-52 items-center justify-center rounded-lg bg-[#0F172A] text-white">
                  <p className="text-sm font-medium">Authenticated Signed-URL Video Player · 1080p HLS</p>
                </div>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex gap-2 text-xs font-semibold">
                    <span className="border-b-2 border-[#2563EB] pb-1 text-[#1E3A5F]">Resources</span>
                    <span className="pb-1 text-[#64748B]">Q&amp;A (4)</span>
                    <span className="pb-1 text-[#64748B]">Live Recordings</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => triggerToast('Lesson progress saved.')}
                    className="inline-flex items-center gap-1 rounded-md bg-[#1E3A5F] px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Mark Lesson Complete
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-xs">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold">Notifications</h3>
                  <Bell className="h-4 w-4 text-[#64748B]" />
                </div>
                <ul className="mt-3 space-y-2.5 text-xs text-[#475569]">
                  <li className="rounded-lg bg-[#EFF6FF] p-2.5 text-[#1E3A5F]">
                    Live Speaking Clinic #4 starts in 12 minutes.
                  </li>
                  <li className="rounded-lg bg-[#F8FAFC] p-2.5 border border-[#E2E8F0]">
                    Assignment #2 graded: <strong>94 / 100</strong>.
                  </li>
                </ul>
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: INSTRUCTOR & ACADEMY PORTAL */}
        {activeTab === 'instructor' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded-md bg-[#1E3A5F] px-2 py-0.5 text-[11px] font-semibold text-white">
                    Workspace: Tariq Rahman Studio
                  </span>
                  <span className="text-xs text-[#64748B]">Switchable with Apex Tech Academy</span>
                </div>
                <h1 className="mt-1 text-2xl font-bold">English Speaking Masterclass</h1>
              </div>
              <span className="rounded-full border border-[#047857]/30 bg-[#ECFDF5] px-3 py-1 text-xs font-semibold text-[#047857]">
                PUBLISHED
              </span>
            </div>

            {/* Course-Scoped Horizontal Tabs (Solves Phase 03 sidebar bug) */}
            <div className="flex gap-1 overflow-x-auto border-b border-[#E2E8F0]">
              {(
                [
                  ['overview', 'Overview'],
                  ['curriculum', 'Curriculum'],
                  ['offerings', 'Offerings & Capacity'],
                  ['students', 'Students & Attendance'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setCourseSubTab(id)}
                  className={`whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-semibold transition ${
                    courseSubTab === id
                      ? 'border-[#2563EB] text-[#1E3A5F]'
                      : 'border-transparent text-[#64748B] hover:text-[#0F172A]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-xs">
                <h2 className="text-base font-semibold">Offering &amp; Recurrence Builder</h2>
                <p className="mt-1 text-xs text-[#64748B]">
                  Generates UTC `Session` rows with global cross-workspace conflict checks.
                </p>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold">Delivery Mode</label>
                    <select className="mt-1 w-full rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-sm">
                      <option>GROUP_LIVE (Configurable Capacity)</option>
                      <option>COHORT</option>
                      <option>ONE_TO_ONE</option>
                      <option>SELF_PACED</option>
                      <option>HYBRID</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold">Max Capacity</label>
                    <input
                      type="number"
                      defaultValue={8}
                      className="mt-1 w-full rounded-md border border-[#CBD5E1] px-3 py-2 font-mono text-sm"
                    />
                  </div>
                </div>
                <div className="mt-3 rounded-lg border border-[#047857]/30 bg-[#ECFDF5] p-3 text-xs text-[#047857]">
                  ✓ Global Conflict Check Passed: 0 overlapping sessions across Individual &amp; Academy workspaces.
                </div>
              </div>

              <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-xs">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold">Academy Staff Permission Bundles</h2>
                  <Users className="h-4 w-4 text-[#64748B]" />
                </div>
                <p className="mt-1 text-xs text-[#64748B]">
                  Apex Tech Academy · Rafiq Ahmed (<code>ACADEMY_STAFF</code>)
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {['Manage Schedules', 'Manage Rosters', 'Post Announcements'].map((perm) => (
                    <span
                      key={perm}
                      className="inline-flex items-center gap-1 rounded-full bg-[#EFF6FF] px-3 py-1 text-xs font-semibold text-[#1E3A5F]"
                    >
                      <Check className="h-3.5 w-3.5 text-[#2563EB]" />
                      {perm}
                    </span>
                  ))}
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#F1F5F9] px-3 py-1 text-xs font-medium text-[#64748B]">
                    Payouts: Owner Only
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 5: ADMIN & FINANCE CONSOLE */}
        {activeTab === 'admin' && (
          <div className="space-y-6">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#2563EB]">
                Platform Administration · Finance &amp; Moderation
              </p>
              <h1 className="mt-1 text-2xl font-bold">Immutable Financial Ledger &amp; Moderation</h1>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-xs">
                <p className="text-xs font-semibold uppercase text-[#64748B]">Platform GMV</p>
                <p className="mt-1 font-mono text-2xl font-bold">$14,820.00</p>
              </div>
              <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-xs">
                <p className="text-xs font-semibold uppercase text-[#64748B]">Escrow Pending</p>
                <p className="mt-1 font-mono text-2xl font-bold text-[#B45309]">$1,940.00</p>
              </div>
              <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-xs">
                <p className="text-xs font-semibold uppercase text-[#64748B]">Available for Payout</p>
                <p className="mt-1 font-mono text-2xl font-bold text-[#047857]">$3,120.00</p>
              </div>
            </div>

            <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-semibold">Append-Only Ledger Entries (Minor-Unit Precision)</h2>
                <button
                  type="button"
                  onClick={() => setConfirmOpen(true)}
                  className="rounded-md bg-[#1E3A5F] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#162C49]"
                >
                  Approve Payout Batch
                </button>
              </div>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs uppercase text-[#64748B]">
                      <th className="px-3 py-2.5">Entry ID</th>
                      <th className="px-3 py-2.5">Workspace</th>
                      <th className="px-3 py-2.5">Type</th>
                      <th className="px-3 py-2.5 text-right">Amount</th>
                      <th className="px-3 py-2.5">State</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    <tr>
                      <td className="px-3 py-2.5 font-mono text-xs">ldg_9012</td>
                      <td className="px-3 py-2.5">Tariq Rahman Studio</td>
                      <td className="px-3 py-2.5 font-mono text-xs">SALE_CREDIT</td>
                      <td className="px-3 py-2.5 text-right font-mono font-semibold text-[#047857]">+$120.00</td>
                      <td className="px-3 py-2.5">
                        <span className="rounded-full bg-[#FFFBEB] px-2 py-0.5 text-xs font-semibold text-[#B45309]">
                          ESCROW_PENDING
                        </span>
                      </td>
                    </tr>
                    <tr>
                      <td className="px-3 py-2.5 font-mono text-xs">ldg_9013</td>
                      <td className="px-3 py-2.5">Tariq Rahman Studio</td>
                      <td className="px-3 py-2.5 font-mono text-xs">COMMISSION_DEBIT</td>
                      <td className="px-3 py-2.5 text-right font-mono font-semibold text-[#B91C1C]">-$18.00</td>
                      <td className="px-3 py-2.5">
                        <span className="rounded-full bg-[#F1F5F9] px-2 py-0.5 text-xs font-semibold text-[#475569]">
                          POSTED
                        </span>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Confirmation Dialog Modal */}
      {confirmOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
        >
          <div className="w-full max-w-md rounded-xl border border-[#E2E8F0] bg-white p-6 shadow-xl">
            <h2 id="confirm-title" className="text-base font-bold text-[#0F172A]">
              Confirm Irreversible Action
            </h2>
            <p className="mt-2 text-sm text-[#475569]">
              This action records an immutable audit log entry and updates workspace balances. Do you want to proceed?
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="rounded-md border border-[#CBD5E1] bg-white px-4 py-2 text-sm font-semibold text-[#0F172A] hover:bg-[#F1F5F9]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmOpen(false);
                  triggerToast('Action confirmed & audit-logged (visual preview).');
                }}
                className="rounded-md bg-[#B91C1C] px-4 py-2 text-sm font-semibold text-white hover:bg-[#991B1B]"
              >
                Confirm Action
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
