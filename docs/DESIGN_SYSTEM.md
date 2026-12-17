# Qudraty LMS — UI/UX Design System

- **Document Version:** 1.0
- **Status:** Draft — Pending Stakeholder Review
- **Phase:** Phase 05 — UI/UX Design System
- **Product Name:** Qudraty LMS
- **Target Stack:** Next.js App Router + Tailwind CSS + `shadcn/ui` (Radix Primitives)
- **Last Updated:** 2026-12-17

---

## 1. Design Philosophy & Visual Direction

**Qudraty LMS** is designed as a calm, authoritative, high-trust EdTech SaaS platform—avoiding generic templates, loud gradients, and visual clutter.

- **Clarity Over Decoration:** Dense operational data (capacities, schedules, timezones, financial ledgers, moderation queues) must be immediately scannable with crisp typographic hierarchy and generous whitespace.
- **Role-Aware Calmness:** Public discovery feels welcoming and editorial; Student learning minimizes distractions around video and live sessions; Instructor, Academy, and Admin portals prioritize structured tables, clear status badges, and safe confirmation dialogs.
- **Theme Strategy:** **Light Mode** is the primary shipping theme for MVP to maximize reading comfort, tabular legibility, and WCAG AA contrast. All colors are defined via semantic CSS variables so **Dark Mode** can be enabled cleanly post-MVP without refactoring components.

---

## 2. Design Tokens

### 2.1 Color Palette (WCAG 2.1 AA Verified)

| Token | Role | Hex | Usage | Contrast vs. `#FFFFFF` |
| :--- | :--- | :--- | :--- | :---: |
| `--brand-primary` | **Qudraty Ink Indigo** | `#1E3A5F` | Primary CTAs, active nav, brand wordmark, key focus accents | **11.4:1 (AAA)** |
| `--brand-primary-hover` | Primary Hover | `#162C49` | Button hover & pressed state | **14.3:1 (AAA)** |
| `--brand-accent` | **Cobalt Action** | `#2563EB` | Inline links, focus rings, active tabs, selected offering border | **5.17:1 (AA)** |
| `--brand-tint` | Subtle Brand Surface | `#EFF6FF` | Selected card tint, info callout background | N/A (surface) |
| `--bg-canvas` | Page Canvas | `#F8FAFC` | Application background behind elevated cards | N/A |
| `--bg-surface` | Card / Panel Surface | `#FFFFFF` | Primary cards, modals, drawers, tables | N/A |
| `--bg-subtle` | Muted Surface | `#F1F5F9` | Table headers, secondary badges, disabled inputs | N/A |
| `--text-primary` | Primary Ink | `#0F172A` | Headings, body copy, primary table values | **17.8:1 (AAA)** |
| `--text-secondary` | Secondary Ink | `#475569` | Descriptions, metadata, timestamps, secondary labels | **7.58:1 (AAA)** |
| `--text-muted` | Muted Ink | `#64748B` | Helper text, placeholder hints (use `>=14px` or bold for AA) | **4.76:1 (AA)** |
| `--border-default` | Hairline Border | `#E2E8F0` | Card dividers, table rows, subtle panel boundaries | N/A |
| `--border-strong` | Input Border | `#CBD5E1` | Form inputs, secondary buttons | N/A |
| `--status-success` | **Emerald** | `#047857` | Published, Approved, Paid Out, Open Seats, Completed | **5.48:1 (AA)** |
| `--status-success-bg` | Success Surface | `#ECFDF5` | Success alerts & badges | N/A |
| `--status-warning` | **Amber** | `#B45309` | Low Seats (`<=2`), `IN_REVIEW`, `PENDING_ESCROW`, `CHANGES_REQUESTED` | **5.02:1 (AA)** |
| `--status-warning-bg` | Warning Surface | `#FFFBEB` | Warning banners & badges | N/A |
| `--status-danger` | **Crimson** | `#B91C1C` | Destructive buttons, Rejected, Full/Cancelled, Form Errors | **6.47:1 (AA)** |
| `--status-danger-bg` | Danger Surface | `#FEF2F2` | Error alerts & inline error containers | N/A |

#### Delivery Mode Semantic Badges
Each of the 5 canonical domain delivery modes (`docs/DOMAIN_MODEL.md`) carries a consistent badge style across Public, Student, Instructor, and Academy screens:
- **`SELF_PACED`:** Slate (`bg-slate-100 text-slate-800 border-slate-300`)
- **`COHORT`:** Indigo (`bg-indigo-50 text-indigo-800 border-indigo-200`)
- **`GROUP_LIVE`:** Blue (`bg-blue-50 text-blue-800 border-blue-200`) — always paired with explicit capacity (e.g., `Group Live · Max 8` or `Group Live · Max 50`)
- **`ONE_TO_ONE`:** Teal (`bg-teal-50 text-teal-800 border-teal-200`)
- **`HYBRID`:** Violet (`bg-violet-50 text-violet-800 border-violet-200`)

### 2.2 Typography

- **Display & Headings:** `Plus Jakarta Sans`, sans-serif (weights `600`, `700`).
- **Body & UI Controls:** `Inter`, sans-serif (weights `400`, `500`, `600`).
- **Monospace (Data & IDs):** `JetBrains Mono`, monospace (weights `400`, `500`) for currency figures (`tabular-nums`), transaction IDs, certificate verification codes, seat ratios (`6 / 8`), and UTC/IANA timestamps.

| Scale Token | Font Size | Line Height | Weight | Tracking | Usage |
| :--- | :---: | :---: | :---: | :---: | :--- |
| `display-lg` | `36px` (`2.25rem`) | `1.15` | 700 | `-0.025em` | Public hero headline |
| `h1` | `28px` (`1.75rem`) | `1.25` | 700 | `-0.02em` | Page headers |
| `h2` | `20px` (`1.25rem`) | `1.3` | 600 | `-0.015em` | Section headers, modal titles |
| `h3` | `16px` (`1rem`) | `1.4` | 600 | `-0.01em` | Card titles, module titles |
| `body` | `14px` (`0.875rem`) | `1.55` | 400 | `0` | Default UI prose, table cells, form inputs |
| `body-sm` | `13px` (`0.8125rem`) | `1.45` | 400/500 | `0` | Secondary metadata, helper text |
| `caption` | `12px` (`0.75rem`) | `1.35` | 600 | `0.04em` | Uppercase eyebrows, table headers, badges |

### 2.3 Spacing Scale (4px Base Grid)
- `4px` (`1`), `8px` (`2`), `12px` (`3`), `16px` (`4`), `20px` (`5`), `24px` (`6`), `32px` (`8`), `48px` (`12`), `64px` (`16`).
- **Standard Card Padding:** `20px` (`p-5`) on desktop, `16px` (`p-4`) on mobile.
- **Section Vertical Rhythm:** `24px` (`space-y-6`) inside dashboards; `48px`–`64px` on public marketing pages.
- **Max Content Width:** `1280px` (`max-w-7xl`) for marketplace & dashboards; `768px` (`max-w-3xl`) for forms/wizards.

### 2.4 Border Radius & Shadows
- **Border Radius:**
  - `rounded-md` (`6px`): Inputs, buttons, dropdown items, badges (`rounded-full` for pill counters).
  - `rounded-lg` (`8px`): Standard cards, alerts, table containers.
  - `rounded-xl` (`12px`): Modals, featured hero cards, drawers.
- **Shadows (Subtle, Layered):**
  - `shadow-xs`: `0 1px 2px rgba(15, 23, 42, 0.05)` (cards & inputs).
  - `shadow-md`: `0 4px 12px rgba(15, 23, 42, 0.08)` (dropdowns, popovers, sticky headers).
  - `shadow-xl`: `0 20px 40px rgba(15, 23, 42, 0.14)` (modals & command palettes).

---

## 3. Core Component Specifications (19 Primitives)

All components map directly to `shadcn/ui` + Radix UI primitives with **strict HTML semantics** (solving Phase 03's nested `<button>` inside `<a>` finding by using `asChild` / polymorphic `LinkButton`).

| # | Component | Variants & States | Key Design & Accessibility Rules |
| :-: | :--- | :--- | :--- |
| 1 | **Button** | `Primary` (`#1E3A5F`), `Secondary` (white + border), `Ghost`, `Destructive` (`#B91C1C`), `Link`; sizes `sm` (`32px`), `md` (`38px`), `lg` (`44px`); states: default, hover, focus-visible ring, disabled, loading spinner. | Never nest `<button>` inside `<a>`; use `asChild` for link-styled buttons. Minimum touch target `40px` on mobile. |
| 2 | **Input & Textarea** | Text, email, password (with visibility toggle), number (capacity/price), date/time, search; states: default, focus (`2px #2563EB`), error (`#B91C1C`), disabled. | Always paired with visible `<label>`, optional helper text, and `aria-describedby` linked error message. |
| 3 | **Dropdown & Select** | Single select (Category, Delivery Mode, Timezone), Multi-select (Days of week), Action Menu (`...` row actions), Workspace Switcher dropdown. | Keyboard navigable (Arrow keys, Enter, Escape) via Radix Select/DropdownMenu; clear checkmark on active selection. |
| 4 | **Modal & Confirmation Dialog** | Standard Dialog (`max-w-lg`), Wide Dialog (`max-w-2xl` for Attendance Roster / Offering Preview), Destructive AlertDialog (Cancel Offering, Revoke Staff, Refund). | Traps keyboard focus, closes on Escape (unless submitting), requires explicit destructive verb (`"Cancel Offering & Refund"` instead of `"OK"`). |
| 5 | **Card** | Standard Surface Card, Interactive Selectable Card (Offering picker with `2px #2563EB` active ring), KPI Stat Card (`tabular-nums` + trend delta). | Crisp `1px #E2E8F0` border + `shadow-xs`; never nest heavy shadows inside cards. |
| 6 | **Table** | Sortable headers, sticky header row, row hover tint, right-aligned numeric/money columns (`font-mono tabular-nums`), pagination footer, horizontal scroll wrapper + mobile card fallback. | Used for Rosters, Ledgers, Payouts, Offerings, and Moderation Queues. |
| 7 | **Tabs** | Horizontal underline tabs (`Overview | Curriculum | Offerings | Students`) and Segmented Control tabs (Delivery filter / Chart range). | Fixes Phase 03 sidebar active-link bug by scoping Course sub-pages under horizontal tabs. |
| 8 | **Badges** | Status badges (`PUBLISHED`, `IN_REVIEW`, `CHANGES_REQUESTED`, `FULL`, `ESCROW_PENDING`), Delivery Mode badges, Role badges (`ACADEMY_OWNER`). | High-contrast text on tinted backgrounds with `1px` matching border; never convey status by color alone (always include text/icon). |
| 9 | **Top Navigation** | Public Header (Logo, Explore, Search bar, Teach/Academies links, Login/Register or User Avatar + Workspace Switcher). Portal Topbar (Breadcrumbs, Global Search, Timezone Pill, Notification Bell, Context Switcher). | Sticky `56px`/`64px` height; crisp bottom hairline border. |
| 10 | **Sidebar** | `240px` desktop fixed sidebar for Student, Instructor, Academy, and Admin portals; collapsible off-canvas drawer on `<1024px`. Includes Workspace Switcher header at top of sidebar. | Clear active pill (`bg-slate-900/5 text-[#1E3A5F] font-semibold` + left `3px` accent bar). |
| 11 | **Charts** | Area/Line charts (Enrollments & GMV over time), Bar charts (Revenue by Instructor / Delivery Format), Radial/Linear Progress Bars (Seat fill rate & lesson completion). | Accessible colorblind-safe palette (`#1E3A5F`, `#0D9488`, `#D97706`, `#6366F1`), clean gridlines, hover tooltips with formatted values, and tabular data summary below for screen readers. |
| 12 | **Alerts & Banners** | Inline `Info`, `Success`, `Warning`, `Danger` callouts (e.g., `"Course is IN_REVIEW — offerings can be drafted but not opened yet"`, `"15:00 seat hold active"`). | Left accent border + icon + concise copy + optional action link. |
| 13 | **Empty States** | Centered neutral icon, clear headline, 1-sentence guidance, and 1 primary CTA (e.g., `"No offerings yet — launch a Self-Paced, Group, or 1-on-1 offering"`). | Never show blank tables or raw `"No data"` text. |
| 14 | **Loading States** | Shimmer skeleton cards/rows matching exact layout geometry (no layout shift / CLS), plus inline button spinners during mutations. | Avoid full-page blocking spinners except initial auth hydration. |
| 15 | **Timezone Pill** | Compact persistent pill (`UTC+6 · Asia/Dhaka`) shown on all scheduling, catalog, and booking views. | Clicking opens quick timezone preference selector. |
| 16 | **Capacity Meter** | Linear bar + mono readout (`6 / 8 seats · 2 left`, amber when `<=2` left, crimson when `FULL · Waitlist Open`). | Reinforces configurable capacity across all group/cohort/hybrid offerings. |
| 17 | **Toast Notifications** | Positioned **top-right** (`top-16 right-4`) below sticky header (fixes Phase 03 bottom-right button overlap); auto-dismiss `4s` for info/success, persistent with close button for errors. | Uses `aria-live="polite"` (info/success) and `aria-live="assertive"` (errors). |
| 18 | **Stepper / Wizard** | Horizontal progress stepper for multi-step onboarding (Instructor/Academy Application) and Checkout (Offering → Coupon/Seat Hold → Payment). | Shows Completed, Active, and Upcoming steps clearly. |
| 19 | **File / Media Dropzone** | Dashed border upload area for video lessons, thumbnails, assignment submissions, and verification docs with progress bar and file-type/size validation. | Shows explicit accepted formats and max size before upload. |

---

## 4. Responsive Design System

| Breakpoint | Viewport | Layout Behavior |
| :--- | :--- | :--- |
| **Desktop** | `>= 1280px` (`xl`) | Persistent `240px` sidebar, multi-column dashboards (3–4 KPI cards, 2:1 split on Course Details & Curriculum Builder), full data tables. |
| **Tablet** | `768px – 1279px` (`md`–`lg`) | Collapsible sidebar drawer (`<1024px`), 2-column KPI grids, stacked 1-column Course Details with sticky bottom Offering/Enroll bar. |
| **Mobile** | `< 768px` (`sm`) | Single-column layout, off-canvas navigation drawer, horizontal scrollable tab bars, tables transform into stacked summary cards. |

### Practical Mobile Instructor Course Management
Instructors frequently check rosters, mark attendance, or adjust 1-on-1 slots on mobile:
- **Sticky Mobile Action Bar:** Course Builder & Offering screens pin primary actions (`Save Draft`, `Publish Offering`) to a clean bottom action bar on mobile.
- **Accordion Curriculum:** Sections collapse/expand cleanly on mobile; lesson rows show compact type badge + duration + quick edit icon.
- **Tap-Friendly Attendance & 1-on-1 Slots:** Attendance toggles (`Present / Late / Absent`) and 1-on-1 availability switches use minimum `44px` tap targets.

---

## 5. Interaction Design & Accessibility Standards

1. **Form Validation Feedback:**
   - Validate on blur and on submit via shared **Zod** schemas; never show aggressive red errors before the user touches a field.
   - Display inline field-level error text beneath the input AND focus the first invalid field on failed submit.
2. **Confirmation Dialogs:**
   - Mandatory confirmation dialog before irreversible or student-impacting actions: **Cancel Offering (triggers refunds)**, **Suspend Course**, **Execute Refund**, **Approve Payout**, **Revoke Academy Member**.
3. **Navigation States & Scroll Reset:**
   - Every SPA route transition resets window scroll to `(0, 0)` (fixing Phase 03 finding).
   - Active sidebar & tab items expose `aria-current="page"`.
   - Unsaved form changes in Course Builder / Offering Builder prompt before navigating away.
4. **Error States:**
   - Distinguish **401 Unauthenticated** (redirect to Login preserving `returnUrl`), **403 Forbidden** (clear workspace/role access explanation + link back to allowed workspace), **404 Not Found**, and **500 Unexpected Error** (friendly retry + support reference ID).
5. **WCAG 2.1 Level AA Accessibility:**
   - Full keyboard navigation (`Tab`, `Shift+Tab`, `Enter`, `Space`, `Escape`) with visible `2px` focus rings (`focus-visible:ring-2 focus-visible:ring-blue-600`).
   - Skip-to-main-content link on every layout.
   - Semantic landmarks (`<header>`, `<nav>`, `<main>`, `<aside>`, `<footer>`) and proper heading hierarchy (`h1` → `h2` → `h3`).
