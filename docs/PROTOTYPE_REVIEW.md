# Qudraty LMS — Low-Fidelity Prototype Review

- **Document Version:** 1.0
- **Phase:** Phase 03 — Low-Fidelity LMS Prototype
- **Product Name:** Qudraty LMS
- **Prototype Location:** `prototype/` (Isolated Vite + React + TypeScript + Tailwind CSS app; zero backend, DB, auth, or payment coupling)
- **Last Updated:** 2026-12-17

---

## 1. Prototype Scope & Technical Verification

The clickable low-fidelity prototype implements all **5 portal areas** (27 routes total) using static mock data and client-side React state:

- **Public Website:** Landing (`/`), Course Discovery (`/discover`), Course Details (`/courses/:courseId`), Instructor Profile (`/instructors/:instructorId`), Academy Profile (`/academies/:academyId`), Login (`/auth/login`), Register (`/auth/register`).
- **Student Portal:** Dashboard (`/student`), Enrolled Courses (`/student/courses`), Course Learning Page (`/student/learn/:courseId`), Class Schedule (`/student/schedule`), Assignments (`/student/assignments`), Progress & Certificates (`/student/progress`).
- **Instructor Portal:** Dashboard (`/instructor`), Course List (`/instructor/courses`), Create Course (`/instructor/courses/new`), Curriculum Builder (`/instructor/courses/:courseId/curriculum`), Offering Creation & Group Capacity (`/instructor/courses/:courseId/offerings`), Scheduling & 1-on-1 Availability (`/instructor/scheduling`), Student Management (`/instructor/students`).
- **Academy Portal:** Dashboard (`/academy`), Team & Permissions (`/academy/team`), Instructor Management (`/academy/instructors`), Academy Courses (`/academy/courses`), Reports (`/academy/reports`).
- **Admin Portal:** Platform Dashboard (`/admin`), Instructor & Academy Review (`/admin/instructors`), Course Moderation (`/admin/moderation`), Payment & Commission Overview (`/admin/payments`).

### Automated & Browser Checks Executed
- **TypeScript Strict Check (`npm run typecheck`):** PASS (`tsc --noEmit`, 0 errors).
- **Production Bundle (`npm run build`):** PASS (`tsc -b && vite build`, built cleanly in 2.30s).
- **Live Browser Verification (`http://localhost:4173`):** PASS — 8/8 interactive scenarios verified, 0 console errors, 0 broken routes.

---

## 2. Scenario Verification & Prototype Screenshots

| # | Scenario | Result | Screenshot Evidence |
| :-: | :--- | :---: | :--- |
| 1 | Visitor discovers a course & views details (shared curriculum + 5 offerings) | **PASS** | [Curriculum](prototype-screenshots/01-course-details-curriculum.png) · [5 Offerings](prototype-screenshots/02-course-details-5-offerings.png) |
| 2 | Student navigates to enrolled course & marks lesson complete (67% → 83%) | **PASS** | [Student Learning Page](prototype-screenshots/03-student-learning-page.png) |
| 3 | Instructor creates a new course draft & redirects to Curriculum Builder | **PASS** | Verified in browser (redirected to `/instructor/courses/<id>/curriculum`) |
| 4 | Instructor creates an 8-person Small Group offering | **PASS** | [8-Person & 50-Person Offerings](prototype-screenshots/04-instructor-offerings-8-and-50.png) |
| 5 | Instructor creates a 50-person Large Group offering | **PASS** | [8-Person & 50-Person Offerings](prototype-screenshots/04-instructor-offerings-8-and-50.png) |
| 6 | Instructor configures 1-on-1 weekly availability slot | **PASS** | [1-on-1 Availability](prototype-screenshots/05-instructor-1on1-availability.png) |
| 7 | Academy owner invites/adds a new instructor | **PASS** | [Academy Add Instructor](prototype-screenshots/06-academy-add-instructor.png) |
| 8 | Admin reviews & approves a submitted course (`IN_REVIEW` → `PUBLISHED`) | **PASS** | [Admin Course Moderation](prototype-screenshots/07-admin-course-moderation.png) |

---

## 3. Which Flows Work Well

1. **Course vs. Offering Comparison (Public):** Showing the shared curriculum once alongside selectable offering cards (Small Group 8 seats, Large Group 50 seats, 1-on-1, Self-Paced, Hybrid) makes Qudraty LMS's core value proposition immediately understandable.
2. **Create Course → Curriculum → Offerings Pipeline (Instructor):** Redirecting automatically from Create Course to Curriculum Builder and offering one-click navigation to Offerings & Capacity creates a natural authoring sequence.
3. **Configurable Capacity Offerings (Instructor):** Removing hard-coded limits and letting instructors configure `maxCapacity` (8, 50, 1, or unlimited) per offering works seamlessly and updates the live offering list immediately.
4. **Cross-Portal Moderation Loop (Instructor → Admin → Public):** Submitting a course in the Instructor Portal and approving it in Admin Course Moderation validates the end-to-end governance flow.
5. **Academy Instructor & Staff Permission Separation:** Separating Instructor onboarding from Staff permission bundles (`manageSchedules`, `manageRosters`, `manageCourses`, `postAnnouncements`, `viewAnalytics`) clearly communicates multi-tenant Academy governance.

---

## 4. Which Flows Are Unclear

1. **Multi-Workspace Context Switching:** The prototype uses a top portal switcher bar (`Public | Student | Instructor | Academy | Admin`). In production, a single user who is both an Independent Instructor and an Academy Instructor in two different academies needs a clear **Workspace Switcher dropdown** so they always know which workspace owns the course they are editing.
2. **Recurring Session Generation vs. Text Schedule Summary:** In the prototype, offering schedules are entered as a single summary string (`Tue & Thu · 20:00 UTC+6`). In production, instructors need a structured **Recurrence Rule Builder** (days, start time, duration, session count, holiday exclusions) that previews generated `Session` rows.
3. **Checkout, Seat Hold & Refund Flow:** Clicking "Enroll" immediately creates a mock enrollment. The intermediate **Checkout Summary** (coupon code entry, 15-minute seat-hold countdown timer, payment gateway handoff, receipt) is not yet visualized.
4. **Course Draft vs. Offering Publishing Dependency:** It should be visually explicit whether an instructor can create draft offerings while a course is still `IN_REVIEW`, and that offerings only become publicly enrollable once the parent `Course` is `PUBLISHED`.

---

## 5. Missing Screens (To Include in Design System & Production)

The following screens were outside the minimal Phase 03 wireframe scope and should be designed in **Phase 05 (UI/UX Design System)** and built in their respective implementation phases:

- **Onboarding Application Wizards:** Instructor Application form and Academy Registration form (with verification document upload).
- **Checkout & Order Summary Screen:** Coupon code input, seat reservation countdown timer, payment gateway redirect, and payment receipt.
- **Public Certificate Verification Page (`/verify/:code`):** Allows employers or guests to verify a student's certificate authenticity.
- **Live Session Detail & Attendance Roster Modal:** Meeting link configuration, recording URL attachment, and per-session attendance table.
- **Student Refund Request & Support Ticket Screens:** Policy eligibility indicator and escalation view for Support Agents.
- **In-App Notification Center:** Bell popover for schedule changes, moderation decisions, grading feedback, and payout updates.
- **Workspace Settings & Payout Account Configuration:** Bank/payout details, academy branding upload, and commission summary.

---

## 6. Navigation & Implementation Issues Found During Browser Testing

1. **SPA Scroll Position Persistence:** Navigating from a scrolled page (e.g., bottom of Course Details) to another portal preserves the previous scroll offset instead of scrolling to the top of the new page. *Fix in production:* Add a `ScrollToTop` effect on route pathname changes.
2. **Invalid Interactive Nesting (`<button>` inside `<a>`):** Several CTA buttons wrap `<WfButton>` inside `<Link>` (`<a><button>...</button></a>`), which violates HTML accessibility semantics and can interfere with keyboard focus. *Fix in production:* Use a polymorphic `LinkButton` / `asChild` pattern (standard with `shadcn/ui`).
3. **Dynamic Route Active-State Highlight:** Visiting `/instructor/courses/:courseId/offerings` highlighted `Course List` in the sidebar instead of `Offerings & Capacity` because the sidebar link pointed to a static sample course ID. *Fix in production:* Use nested course context tabs (`Overview | Curriculum | Offerings | Students`) inside `/instructor/courses/[courseId]/...`.
4. **Floating Toast Overlap on Narrow Viewports:** The bottom-right toast notification can briefly overlap bottom-right form buttons on smaller screens. *Fix in production:* Place toasts top-right below the header with dismiss controls.
5. **Minor Copy Pluralization:** Labels such as `"1 Offerings"` and `"1 Assigned Courses"` need proper singular/plural formatting.

---

## 7. Key UX Improvements for Phase 05 (UI/UX Design System)

- **Course-Scoped Sub-Navigation:** Move `Curriculum Builder` and `Offerings & Capacity` into a dedicated horizontal tab bar inside each Course workspace page rather than top-level sidebar items pointing to a single sample course.
- **Timezone Banner Everywhere:** Show an explicit timezone pill (e.g., `All times shown in Asia/Dhaka (UTC+6)`) on Course Details, 1-on-1 Booking, and Student/Instructor schedules.
- **Visual Capacity Indicators:** Use clear seat progress indicators (`6 / 8 seats filled · 2 left`) and distinct visual badges for the 5 delivery models so students never confuse a Self-Paced track with a Live Cohort.
- **Inline Moderation Checklist:** On Admin Course Moderation, show a structured checklist (Syllabus complete, Preview video valid, Pricing/Category appropriate) alongside Approve / Request Changes actions.
