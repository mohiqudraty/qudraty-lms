# Qudraty LMS — High-Fidelity UI Screen Specifications

- **Document Version:** 1.0
- **Status:** Draft — Pending Stakeholder Review
- **Phase:** Phase 05 — UI/UX Design System
- **Product Name:** Qudraty LMS
- **Depends On:** `docs/DESIGN_SYSTEM.md`, `docs/DOMAIN_MODEL.md`, `docs/PROTOTYPE_REVIEW.md`
- **Last Updated:** 2026-12-17

---

## Overview

This document specifies the high-fidelity layout, visual hierarchy, states, and key interactions for all **12 core screen areas** of **Qudraty LMS**, resolving every missing screen and UX gap identified in `docs/PROTOTYPE_REVIEW.md`.

---

### 1. Public Marketplace (`/`, `/discover`)
- **Layout:** Clean sticky top navigation (Qudraty wordmark, Explore Categories dropdown, Search input, "Teach on Qudraty", Login / Get Started). Hero section uses asymmetric 2-column grid (value proposition + live multi-format visual card preview).
- **Discovery Filters:** Collapsible filter rail on desktop / filter drawer on mobile: Category, Delivery Mode (`Self-Paced`, `Cohort`, `Group Live`, `1-on-1`, `Hybrid`), Price Range, Level, Language, and Open Seats toggle.
- **Course Card Anatomy:** 16:9 thumbnail, Category & Workspace type badge (`Academy` or `Instructor`), Course Title (2-line clamp), Lead Instructor/Academy link, Delivery Mode pills showing available formats & starting price, and `"Compare N Offerings →"` link button.
- **States:** Shimmer card skeletons while filtering; clean Empty State with `"Clear Filters"` CTA when zero matches.

---

### 2. Course Details (`/courses/[slug]`)
- **Layout:** 2:1 desktop split (`lg:grid-cols-3`). Left 2 columns: Course header, breadcrumb, rating & verified workspace badge, promo video player, Learning Outcomes grid, Accordion Shared Curriculum (sections + lessons with `Free Preview` modal trigger), Instructor/Academy summary card.
- **Right Sticky Offering Selector (`lg:sticky lg:top-20`):**
  - Explicit **Timezone Pill** (`Times shown in Asia/Dhaka · UTC+6`).
  - Selectable Offering Cards stacked cleanly: each card displays Delivery Mode badge, Batch/Offering label, Instructor name, Price (`font-mono`), Schedule summary, and **Capacity Meter** (e.g., `6 / 8 seats · 2 left` in amber, or `FULL · Join Waitlist` in crimson).
  - When `ONE_TO_ONE` offering is selected, an inline **Available Slot Picker** expands showing open slots converted to the user's timezone.
  - Primary CTA button (`Enroll Now — $120`, `Book Selected Slot — $35`, or `Join Waitlist`).
- **Mobile:** Offering selector collapses into a sticky bottom bar (`Starting at $29 · Choose Offering`) that opens a full-height sheet.

---

### 3. Instructor Profile (`/instructors/[handle]`)
- **Header:** Verified Instructor badge, avatar, headline, bio, languages, total learners taught, and average rating.
- **Tabs:** `Active Offerings` | `Courses` | `1-on-1 Availability`.
- **1-on-1 Availability Preview:** Shows upcoming open weekly windows with direct `"Book 1-on-1"` entry into their 1-on-1 offering.

---

### 4. Academy Profile (`/academies/[slug]`)
- **Header:** Academy banner, logo, Verified Academy badge, mission statement, instructor count, and active cohort count.
- **Sections:** Featured Academy Offerings, **Instructor Roster Grid** (cards linking to each Academy Instructor's bio & assigned courses), and Published Academy Catalog.

---

### 5. Student Dashboard (`/student`)
- **Header:** Greeting + active timezone pill + Notification Bell.
- **Top Row (3 KPI Cards):** Active Enrollments, Next Live Class Countdown (with direct `"Join Lobby"` CTA enabled 15 minutes before start), Certificates Earned.
- **Primary Section:** `"Continue Learning"` cards showing Delivery Mode badge, linear progress bar, next milestone/session, and `"Resume"` LinkButton.
- **Secondary Rail:** Upcoming Live Sessions timeline (next 7 days) + Pending Assignments due soon.

---

### 6. Student Learning Interface (`/student/learn/[enrollmentId]`)
- **Focus-First Layout:** Distraction-free top bar (`← Back to My Courses`, Course Title, linear progress bar, `"Join Live Class"` button for Cohort/Group/Hybrid).
- **Desktop Split:** Left `70%` primary stage (Authenticated Video Player with signed URL playback, lesson title, `"Mark Complete"` toggle, tabs below: `Overview & Resources` | `Q&A Discussion` | `Live Recordings`); Right `30%` collapsible Curriculum Sidebar with checkmarks per lesson.
- **Mobile:** Video player pinned at top, tabbed below into `Lessons | Resources | Q&A`.

---

### 7. Instructor Dashboard (`/workspace/[workspaceId]/instructor`)
- **Context Header:** Workspace Switcher (`Tariq Rahman Studio — Individual` vs. any joined Academies) + `"+ Create Course"` primary CTA.
- **KPI Grid (4 Cards):** Published Courses, Active Offerings, Total Active Learners, Net Balance (`Available` vs. `Pending Escrow` in `font-mono`).
- **Operational Panels:** Upcoming Live Sessions & 1-on-1 Bookings (with `"Start / Open Link"` and `"Mark Attendance"` buttons), Pending Assignment Grading queue, and Recent Enrollments feed.

---

### 8. Course Builder (`/workspace/[workspaceId]/courses/[courseId]/...`)
- **Course-Scoped Horizontal Tabs (Solves Phase 03 Nav Issue):** `Overview` | `Curriculum` | `Offerings & Capacity` | `Students & Attendance` | `Settings`.
- **Status Banner:** Clearly shows `DRAFT`, `IN_REVIEW`, `CHANGES_REQUESTED` (with Moderator feedback box), or `PUBLISHED`, plus `"Submit for Moderation"` button with live readiness checklist (≥1 section, ≥1 lesson, category set, outcomes filled).
- **Curriculum Tab:** Drag/reorderable Sections (`CourseSection`) with inline `"+ Add Lesson"` drawer supporting Video upload dropzone, Text editor, Downloadable Resource, Quiz, or Assignment.

---

### 9. Offering & Scheduling Builder (`/workspace/[workspaceId]/courses/[courseId]/offerings`)
- **Offering Creation Drawer / Form:**
  - Delivery Mode radio cards (`SELF_PACED`, `COHORT`, `GROUP_LIVE`, `ONE_TO_ONE`, `HYBRID`).
  - **Configurable Capacity Control:** Numeric input (`maxCapacity >= 2` for Group/Cohort/Hybrid, locked to `1` per slot for 1-on-1, optional/unlimited toggle for Self-Paced) + Waitlist toggle.
  - Pricing (minor-unit safe currency input), Enrollment Open/Close dates, Cohort Start/End dates.
  - **Structured Recurrence Rule Builder:** Select days of week, local start time, duration, timezone, and occurrence count — previews exact generated `Session` dates with live **Global Conflict Check** warning if the instructor is busy in another offering/workspace.
  - **Publish Dependency Banner:** If parent `Course` is not yet `PUBLISHED`, allows saving as `DRAFT` while explaining why `"Open for Enrollment"` is disabled (`BR-08`).
- **1-on-1 Availability Tab (`/scheduling`):** Weekly grid + date-specific blackout overrides, synced against global instructor sessions.

---

### 10. Academy Management (`/workspace/[workspaceId]/academy/...`)
- **Sidebar Modules:** `Dashboard`, `Team & Permissions`, `Instructors`, `Academy Courses`, `Offerings & Batches`, `Reports`, `Payouts & Settings` (Owner-only).
- **Team & Permissions Screen:** Table of members with role badge (`ACADEMY_OWNER`, `ACADEMY_ADMIN`, `ACADEMY_STAFF`) and interactive permission bundle switches (`Manage Schedules`, `Manage Rosters`, `Manage Courses`, `Post Announcements`, `View Analytics`) — Owner row locked against self-demotion.
- **Instructor Management Screen:** Invite modal (Name, Email, Specialty) + instructor list showing assigned courses/offerings and `"Assign to Offering"` action.
- **Reports Screen:** Batch fill-rate bars across cohorts/groups, cross-instructor enrollment table, and revenue summary.

---

### 11. Admin Dashboard & Moderation (`/admin/...`)
- **Role-Scoped Modules:** Only modules permitted by the operator's role (`Course Moderator`, `Support Agent`, `Finance Administrator`, `Super Administrator`) appear in the sidebar.
- **Course Moderation Queue (`/admin/moderation`):** Split view — left list of `IN_REVIEW` courses; right preview panel showing syllabus, free preview, workspace verification badge, **Inline Quality Checklist**, structured feedback textarea, and `Approve & Publish` / `Request Changes` / `Reject` buttons.
- **Instructor & Academy Review (`/admin/applications`):** Verification document viewer + Approve/Request Changes/Reject workflow.
- **Support & Reports (`/admin/reports`):** Content abuse tickets + read-only Enrollment Diagnostic inspector for Support Agents.

---

### 12. Payment & Financial Screens (`/checkout/[offeringId]`, `/workspace/.../finance`, `/admin/finance`)
- **Student Checkout (`/checkout/[offeringId]`):**
  - 3-step indicator (`Offering` → `Review & Coupon` → `Payment`).
  - Live **15-Minute Seat Hold Countdown Banner** (`Seat reserved for 14:32`).
  - Coupon code input with instant breakdown (List Price, Discount, Discount Funded By, Total Due in `font-mono`).
  - Payment gateway handoff container + Receipt confirmation state.
- **Instructor / Academy Finance View:** Summary cards (`Pending Escrow`, `Available for Payout`, `Lifetime Paid Out`), `"Request Payout"` modal (Owner-only), and immutable append-only `LedgerEntry` table.
- **Finance Admin Console (`/admin/finance`):** Platform GMV, Net Commission Revenue, Refund Approval Queue (showing policy eligibility calculation), and Payout Batch Approval table with confirmation dialog and CSV statement export.
