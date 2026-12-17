# Qudraty LMS — Product Requirements Document (PRD)

- **Document Version:** 1.0
- **Status:** Draft — Pending Stakeholder Review
- **Phase:** Phase 01 — Product Discovery & Requirements
- **Product Name:** Qudraty LMS
- **Last Updated:** 2026-12-17

---

## 1. Executive Product Summary

**Qudraty LMS** is a multi-instructor Learning Management System (LMS) and Course Marketplace designed to serve independent instructors, training academies, and learners on a single unified platform.

Unlike traditional course marketplaces that force every course into a single pre-recorded format, Qudraty LMS separates **curriculum content (`Course`)** from **commercial delivery (`Course Offering`)** and **scheduled events (`Session`)**. This enables an individual teacher or a multi-instructor academy to author a course once and launch it simultaneously across multiple formats—self-paced recorded learning, small-group live classes, large-group cohorts, private one-to-one sessions, and hybrid programs—each with configurable capacity, pricing, and schedules.

Qudraty LMS is built as a **Modular Monolith** on Next.js (App Router), TypeScript, PostgreSQL, and Prisma, prioritizing multi-tenant workspace isolation, transactional data integrity (seat capacity, bookings, payments, commissions), and a phased release strategy starting with a focused, production-grade **MVP**.

---

## 2. Product Vision & Business Objectives

### 2.1 Product Vision

To become the most flexible teaching and learning operating system where any independent educator or training academy can package, schedule, sell, and deliver structured learning—live, recorded, or hybrid—while giving students a seamless discovery, enrollment, and classroom experience.

### 2.2 Business Objectives

| ID | Objective | Primary Value Driver | Target Measure (Post-Launch KPIs) |
| :--- | :--- | :--- | :--- |
| BO-01 | **Supply Acquisition** | Enable both solo instructors and multi-instructor academies to onboard and publish offerings quickly. | Time from signup to first published offering; active instructors & academies. |
| BO-02 | **Delivery Flexibility** | Allow a single course curriculum to monetize across multiple delivery modes without duplicating content. | Average offerings per published course; share of live/hybrid vs. self-paced enrollments. |
| BO-03 | **Marketplace Liquidity** | Connect students with verified courses, clear schedules, and transparent pricing. | Discovery-to-enrollment conversion rate; repeat student enrollment rate. |
| BO-04 | **Trust & Operational Integrity** | Ensure accurate seat limits, reliable scheduling, moderated quality, and transparent financial ledgers. | Zero overbooked live seats; 100% reconciled commission/payout ledgers; moderation SLA. |
| BO-05 | **Sustainable Unit Economics** | Generate recurring marketplace commission revenue with optional academy/subscription expansion. | Gross Merchandise Value (GMV), net platform take-rate, refund rate below threshold. |

---

## 3. Target Audiences & User Personas

A single Qudraty LMS user account may hold **multiple roles simultaneously** (e.g., a user can enroll as a Student in one course while operating as an Independent Instructor or Academy Staff in another).

### 3.1 Role Overview

| User Role | Scope | Primary Goal on Qudraty LMS |
| :--- | :--- | :--- |
| **Guest** | Public | Browse catalog, inspect syllabi, offerings, schedules, instructors, and academies before registering. |
| **Student** | Personal | Discover offerings, purchase/enroll, book 1-on-1 slots, attend live classes, watch recorded lessons, take assessments, earn certificates. |
| **Instructor** | Individual Workspace or Academy Workspace | Create courses, configure offerings and schedules, manage availability, teach live sessions, grade work, track earnings. |
| **Academy Owner** | Academy Workspace | Register and brand an academy, invite instructors and staff, oversee courses/offerings, configure academy revenue rules, manage academy payouts. |
| **Academy Staff** | Academy Workspace (Scoped Permissions) | Assist with scheduling, enrollment support, course administration, and student operations according to assigned permissions. |
| **Moderator** | Platform-Wide | Review instructor/academy verification applications, approve/reject submitted courses, handle content reports and quality compliance. |
| **Finance Admin** | Platform-Wide | Monitor transactions, manage refunds, verify commission splits, approve and reconcile instructor/academy payouts. |
| **Super Admin** | Platform-Wide | Configure global platform settings, manage categories, roles, feature policies, commission defaults, and audit logs. |

### 3.2 Detailed User Personas

1. **Amina — The Career-Focused Learner (Student)**
   - **Context:** Working professional seeking an *English Speaking Masterclass* with live practice in a small group (max 8 learners) after work hours.
   - **Needs:** Clear timezone-adjusted schedules, transparent seat availability, reliable class reminders, recorded backups, and a verifiable completion certificate.
   - **Frustrations:** Buying a course only to find overcrowded classes, confusing schedules, or missing recordings.

2. **Tariq — The Independent Subject-Matter Expert (Independent Instructor)**
   - **Context:** Experienced IELTS & Spoken English coach who currently juggles Zoom links, Google Sheets, and manual bank transfers.
   - **Needs:** One workspace to author his curriculum once, then offer a 50-seat cohort, an 8-seat premium speaking group, 1-on-1 tutoring slots, and a self-paced recorded version—all with automated enrollment and payout tracking.
   - **Frustrations:** Re-uploading the same lessons for every batch, chasing payments, and manually managing double-booked 1-on-1 slots.

3. **Farhana — The Training Institute Director (Academy Owner)**
   - **Context:** Runs a 12-instructor language and tech academy with 3 operations coordinators.
   - **Needs:** A branded Academy Workspace where her staff manage batches and schedules, her instructors teach assigned offerings, and revenue is tracked at the academy level with clear visibility into instructor compensation.
   - **Frustrations:** Platforms built only for solo creators that lack staff permissions, multi-instructor assignment, or academy-level reporting.

4. **Rafiq — Operations Coordinator (Academy Staff)**
   - **Context:** Manages batch creation, schedule updates, and student attendance follow-ups for Farhana's academy.
   - **Needs:** Role-scoped access to scheduling and rosters without access to sensitive academy bank/payout settings.

5. **Nadia — Marketplace Quality Lead (Moderator)**
   - **Context:** Ensures published courses meet Qudraty LMS quality, copyright, and safety standards.
   - **Needs:** A structured review queue with course preview, instructor credentials, approval/revision-request workflow, and audit trail.

6. **Kamal — Financial Controller (Finance Admin)**
   - **Context:** Oversees marketplace payments, refunds, platform commissions, and instructor/academy disbursements.
   - **Needs:** Immutable transaction ledgers, clear holding-period tracking, refund reconciliation, and payout approval workflows.

---

## 4. Core User Problems & Platform Solutions

| Problem Area | Current Pain Point | Qudraty LMS Solution |
| :--- | :--- | :--- |
| **Content Duplication** | Instructors must duplicate entire courses to run different batch sizes, prices, or formats. | Strict separation of **Course** (curriculum) and **Course Offering** (delivery mode, price, capacity, schedule). |
| **Rigid Delivery Formats** | Most LMS platforms only support recorded courses OR basic live meetings—not both together. | Native support for Self-Paced, Cohort, Fixed Group, Private 1-on-1, and Hybrid offerings under one roof. |
| **Hard-Coded Limits** | Fixed class sizes prevent offering both intimate 8-seat workshops and 50-seat seminars. | Fully configurable `maxCapacity` per offering (1, 8, 50, custom, or unlimited for self-paced) enforced transactionally. |
| **Solo vs. Academy Gap** | Academies struggle on solo-creator platforms due to missing team roles and shared catalogs. | Dual workspace architecture: **Individual Instructor Workspace** and **Academy Workspace** with granular RBAC. |
| **Scheduling Chaos** | Manual timezone conversion, double-booked 1-on-1 slots, and ad-hoc meeting links. | Structured `Session` model, recurring schedule generator, instructor availability calendar, and conflict prevention. |
| **Financial Opacity** | Disputed commissions, messy refund deductions, and delayed manual spreadsheets. | Double-entry/ledger-style earnings tracking, configurable commission rules, refund settlement rules, and payout audit trails. |

---

## 5. Core Domain Concept: Workspace, Course, Offering & Session

To ensure long-term extensibility, Qudraty LMS enforces a clean separation of concerns:

1. **Workspace:** The ownership boundary for courses, offerings, branding, and revenue.
   - *Individual Instructor Workspace:* Owned by one instructor.
   - *Academy Workspace:* Owned by an Academy Owner, with invited Instructors and permissioned Academy Staff.
2. **Course (Curriculum Blueprint):** The reusable academic structure—title, description, category, learning outcomes, syllabus, modules, lessons, and baseline assessments/resources. A Course by itself is not directly purchasable until it has at least one active Offering.
3. **Course Offering (Commercial & Delivery Instance):** A specific published way to take a Course, defining:
   - Delivery type (Self-Paced, Cohort, Fixed-Schedule Group, One-to-One, Hybrid)
   - Assigned lead/supporting instructor(s)
   - Pricing, currency, and promotional eligibility
   - Configurable learner capacity (`maxCapacity`) and enrollment window
   - Start/end dates (for cohorts/groups) or availability rules (for 1-on-1)
4. **Session (Scheduled Live Event):** An individual live class or 1-on-1 appointment belonging to an Offering, with start/end timestamps (stored in UTC, displayed in user timezone), meeting link/provider reference, attendance roster, and optional recording link.

**Example — Same Course, Five Simultaneous Offerings:**
- **Course:** *English Speaking Masterclass*
  - *Offering 01 (Small Group):* Capacity `8`, weekly live classes, Tue/Thu 19:00 UTC+6.
  - *Offering 02 (Large Group):* Capacity `50`, weekly live classes, Sat 15:00 UTC+6.
  - *Offering 03 (Private 1-on-1):* Capacity `1` per slot, student books from instructor's open availability.
  - *Offering 04 (Self-Paced):* Unlimited capacity, on-demand recorded modules + quizzes.
  - *Offering 05 (Hybrid):* Capacity `20`, recorded core lessons + weekly live speaking clinic.

---

## 6. Course Delivery Models

Qudraty LMS must natively support all of the following delivery models without hard-coding class capacities:

| Delivery Model | Content Structure | Live Sessions | Capacity Rule | Enrollment & Scheduling Behavior |
| :--- | :--- | :--- | :--- | :--- |
| **Self-Paced Recorded** | Modules, recorded video lessons, downloadable resources, self-graded quizzes. | None | Unlimited (or optional cap). | Rolling enrollment; immediate access upon payment. |
| **Instructor-Led Cohort** | Time-bound curriculum unlocked sequentially or by week + live classes + group milestones. | Structured recurring live schedule over fixed start/end dates. | Configurable integer (e.g., 15, 30, 50). | Enrollment closes on cutoff date or when capacity is reached. |
| **Fixed-Schedule Group** | Focused group classes (e.g., conversation practice, exam prep) with fixed timetable. | Fixed recurring weekly/bi-weekly sessions. | Configurable integer (e.g., 8 for small group, 50 for large group). | Batch-based enrollment; supports multiple parallel batches of the same course. |
| **One-to-One Private Lessons** | Personalized curriculum or structured package (single session or multi-session pack). | Student books individual slots from instructor's availability calendar. | `1` learner per booked slot (configurable as `1` by default). | Real-time slot conflict prevention; supports rescheduling/cancellation windows. |
| **Hybrid Learning** | Recorded asynchronous lessons paired with scheduled live Q&A, workshops, or labs. | Periodic live sessions (recurring or milestone-based). | Configurable integer (e.g., 20, 40) based on live component capacity. | Combines on-demand progress tracking with live attendance tracking. |

### Scheduling & Capacity Rules
- **Configurable Capacity:** Capacity is stored per Offering (never hard-coded in application logic). Valid values: positive integer `>= 1` or `null` (unlimited, restricted to Self-Paced).
- **Multiple Offerings per Course:** A single Course may have multiple active, upcoming, and archived Offerings concurrently, taught by the same instructor or different instructors (within an Academy Workspace).
- **Schedule Types:** Offerings must support both **recurring schedules** (e.g., every Monday and Wednesday for 8 weeks, excluding holidays) and **individual/ad-hoc sessions** (custom dates/times).
- **Timezone Safety:** All session timestamps are stored in UTC and rendered in each user's local timezone with explicit timezone labels.

---

## 7. Functional Requirements

### FR-01: Identity, Multi-Role Access & Workspace Management
- Users register once with email/password or supported OAuth provider and hold a single unified identity.
- Users can hold multiple roles concurrently (e.g., Student + Instructor + Academy Staff) and switch context cleanly between Student Portal, Instructor Workspace, Academy Workspace(s), and Admin Console.
- Strict tenant/workspace isolation: users in Workspace A cannot view or modify private drafts, rosters, or financials of Workspace B.

### FR-02: Instructor Onboarding
- Any registered user can apply to become an Independent Instructor by submitting profile details (bio, expertise, credentials, payout readiness, sample/verification info).
- Platform Moderators review and approve, request revisions, or reject applications with documented reasons.
- Upon approval, an Individual Instructor Workspace is provisioned automatically.

### FR-03: Academy Onboarding & Staff Management
- A user can apply to create an Academy Workspace by submitting academy details (name, logo, description, contact/legal details, verification documents).
- Upon Moderator/Admin approval, the applicant becomes the **Academy Owner**.
- Academy Owners can invite Instructors and Academy Staff via email with role-based permissions (e.g., course manager, scheduler, enrollment support, viewer) and revoke access at any time.

### FR-04: Course Creation & Publication Workflow
- Instructors (and authorized Academy Staff) can build a Course using a structured Course Builder: metadata, category, level, language, prerequisites, learning outcomes, thumbnail/promo video, modules, lessons (video, text, downloadable attachments), and assessments.
- Course lifecycle states: `DRAFT` → `IN_REVIEW` → `CHANGES_REQUESTED` / `APPROVED` → `PUBLISHED` → `ARCHIVED` / `SUSPENDED`.
- Updating a published course's content must not break active enrollments or historical completion records.

### FR-05: Course Offering & Multi-Format Launch
- From any approved/published Course, an Instructor or authorized Academy Manager can create one or more Offerings.
- Each Offering configures: title/batch label, delivery model, assigned instructor(s), price & currency, capacity (`maxCapacity`), enrollment open/close dates, start/end dates, refund policy tier, and visibility (Public Marketplace vs. Unlisted/Invite-Only).
- Offering lifecycle states: `DRAFT`, `SCHEDULED`, `OPEN_FOR_ENROLLMENT`, `IN_PROGRESS`, `COMPLETED`, `CANCELLED`, `ARCHIVED`.

### FR-06: Batch, Cohort & Capacity Management
- Track live seat counts (`enrolledCount`, `reservedCount`, `availableSeats`).
- Enforce hard capacity limits at checkout/enrollment using atomic database transactions so overbooking cannot occur under concurrent requests.
- Support temporary seat reservation (hold window, e.g., 10–15 minutes) during checkout before payment confirmation.
- Support waitlist capture when an offering reaches capacity (Version 1.1).

### FR-07: Class Scheduling & Instructor Availability
- Generate recurring live sessions from rules (days of week, start time, duration, session count or end date) and allow editing/rescheduling individual session occurrences.
- Instructors define weekly recurring availability blocks and date-specific overrides/blackouts for One-to-One offerings.
- Prevent double-booking of an instructor across overlapping live sessions or 1-on-1 bookings across all their offerings/workspaces.
- Notify enrolled students automatically when a session is scheduled, rescheduled, or cancelled.

### FR-08: Public Course Marketplace & Discovery
- Guests and Students can browse and search published offerings by keyword, category, subcategory, delivery format, price range, language, level, start date, and rating.
- Course detail pages display the shared curriculum alongside selectable active Offerings (showing format, instructor, schedule, remaining seats, and price).
- Dedicated public profile pages for Instructors and Academies showcasing verified badges, bio, ratings, and active offerings.

### FR-09: Student Enrollment
- Students select a specific Offering (and available time slot(s) for 1-on-1 offerings) to enroll.
- Free offerings enroll immediately (subject to capacity); paid offerings proceed through checkout.
- Enrollment states: `PENDING_PAYMENT`, `ACTIVE`, `COMPLETED`, `CANCELLED`, `REFUNDED`, `EXPIRED`.
- Prevent duplicate active enrollment by the same student in the same offering.

### FR-10: Payments, Promotional Discounts & Refunds
- Support secure checkout via an integrated payment gateway adapter (real sandbox/production gateway; no fake payment marked as production).
- Support promotional discount codes (percentage or fixed amount, validity window, usage limit, applicable scope: platform-wide, workspace, or specific offering).
- Record gross price, discount amount, discount funding source (platform vs. instructor/academy), payment gateway fee, net amount, and tax metadata.
- Support full and partial refund workflows triggered by student request (within policy) or admin/instructor cancellation, automatically revoking/updating enrollment status and adjusting unsettled earnings.

### FR-11: Instructor & Academy Commissions and Payouts
- Automatically calculate revenue split upon completed payment:
  - Platform commission (percentage based on configurable platform default or workspace agreement).
  - Net workspace earnings (Instructor or Academy).
  - For Academies: optional internal revenue tracking between Academy and assigned Instructor (V1.1/configurable).
- Funds enter a `PENDING` (holding/escrow) state during the refund eligibility window before becoming `AVAILABLE` for payout.
- Payout requests/batches are reviewed and settled by Finance Admin with full audit logs and downloadable statements.

### FR-12: Student Learning Management, Live Classroom & Attendance
- Student Dashboard displays active enrollments, upcoming live sessions (with countdown and join button), self-paced progress percentages, and pending assessments.
- Recorded Learning Player: secure authenticated video playback (signed URLs / protected streaming), lesson completion tracking, resume playback position, downloadable resources.
- Live Classroom: session lobby with meeting join link (via supported video conferencing integration/adapter, e.g., Zoom/Google Meet/LiveKit/Jitsi), attendance marking (automatic join log and/or manual instructor roster confirmation), and post-class recording attachment.

### FR-13: Assessments & Certificates
- **Quizzes:** Multiple-choice (single/multi-select), true/false, short answer; configurable passing score, attempt limits, time limits, and automated grading for objective questions.
- **Assignments:** Instructions, file/text submissions, due dates, instructor rubric/score + written feedback.
- **Certificates:** Auto-generated upon meeting offering completion criteria (e.g., required lessons completed, minimum attendance for live/hybrid, passing assessment score), with a unique verification code and public verification URL.

### FR-14: Communication & Notifications
- Course/Offering announcements posted by instructors/staff to enrolled students.
- Lesson/Offering Q&A discussion threads.
- Direct messaging between enrolled students and instructors (rate-limited/moderated) — Version 1.1.
- Multi-channel notifications: in-app notification center + transactional emails (enrollment confirmation, payment receipt, session reminders, reschedule alerts, grading updates, payout status).

### FR-15: Platform Moderation
- Moderation queues for: (a) Instructor applications, (b) Academy applications, (c) Course publication submissions, and (d) User-submitted content/behavior reports.
- Moderators can approve, request changes (with structured feedback), reject, or temporarily suspend a course/offering while preserving existing student records.
- Every moderation decision logs actor, timestamp, reason, and before/after state.

### FR-16: Administration & Reporting
- **Super Admin:** Manage categories, platform-wide commission defaults, system settings, role assignments, and security audit logs.
- **Finance Admin:** View GMV, net revenue, pending vs. available balances, refund ledger, and process payout batches.
- **Analytics Dashboards:**
  - *Student:* Learning progress, attendance rate, quiz/assignment scores.
  - *Instructor:* Enrollments by offering, completion rates, attendance, revenue & payout history.
  - *Academy:* Cross-instructor enrollments, batch fill rates, revenue breakdown, staff activity.
  - *Platform:* GMV, active learners, top categories/offerings, conversion funnels, refund rates, moderation SLA.

---

## 8. Non-Functional Requirements

| Category | Requirement |
| :--- | :--- |
| **Security & Authorization** | Enforce authentication and role/workspace authorization on every server action and API route (deny-by-default). Strict tenant isolation between workspaces. Input validation via Zod on all boundaries. Protection against OWASP Top 10 (XSS, CSRF, SQLi, IDOR, mass assignment). |
| **Data Integrity & Concurrency** | ACID database transactions for seat reservation, enrollment creation, 1-on-1 slot booking, payment capture, refund processing, and ledger entries. Idempotency keys on all payment and webhook handlers. |
| **Performance** | Public catalog pages target LCP < 2.5s and p95 API latency < 300ms under normal load. Paginated queries on all list endpoints; indexed database lookups for catalog filtering and schedule queries. |
| **Scalability** | Modular Monolith designed with clean domain boundaries (`identity`, `workspace`, `catalog`, `scheduling`, `enrollment`, `billing`, `learning`, `assessment`, `moderation`) so high-load modules (media processing, notifications, realtime) can scale independently via background queues (Redis/BullMQ) when justified. |
| **Reliability & Availability** | Graceful error handling with user-friendly messages, automated database backups, and health-check endpoints. No silent failures on webhooks or notifications (dead-letter / retry tracking). |
| **Media Security** | Private course videos and paid resources must never be publicly accessible via static guessable URLs; access must require enrollment verification and time-limited signed URLs. |
| **Accessibility & UX** | WCAG 2.1 Level AA compliance (keyboard navigation, semantic HTML, ARIA attributes, color contrast). Fully responsive across desktop, tablet, and mobile viewports. |
| **Timezone & Localization Readiness** | Store all timestamps in UTC; convert cleanly to user-selected timezone. Structure UI copy and currency formatting cleanly so future multi-language (e.g., English/Bengali/Arabic) and multi-currency support can be added without schema rewrites. |
| **Auditability** | Immutable audit logs for financial ledger entries, role/permission changes, moderation actions, and refund/payout approvals. |

---

## 9. Business Model & Revenue Architecture

> **Important Note:** Specific percentages, holding durations, and pricing tiers below are **documented planning assumptions** and must be configurable via Platform Settings rather than hard-coded. Final commercial policies require stakeholder confirmation before production launch.

### 9.1 Revenue Streams

1. **Marketplace Transaction Commission (Primary — MVP)**
   - Qudraty LMS charges a configurable percentage commission on each paid offering enrollment.
   - *Planning Assumption:* Default commission rate (e.g., 15%–20%) configurable globally, with optional per-workspace overrides (e.g., negotiated lower rate for large Academies or instructor-referred traffic).
2. **Academy SaaS / Workspace Subscription Plans (Secondary — V1.1 / Future)**
   - Free/Standard Academy tier (commission-based) vs. Pro Academy tier (monthly/annual subscription unlocking lower commission rates, higher staff/instructor seats, custom branding, and advanced analytics).
3. **Student Subscription / Learning Pass (Optional — Future)**
   - Optional recurring pass granting access to participating **Self-Paced** courses only (excluding capacity-constrained live cohorts and 1-on-1 sessions unless explicitly bundled). Revenue pool distributed to participating creators by watch-time/completion weight.

### 9.2 Revenue Flow, Splits & Ledger Rules

- **Gross Sale** = Offering List Price − Promotional Discount.
- **Discount Attribution:**
  - *Instructor/Academy-funded coupon:* Discount reduces the gross amount before commission split.
  - *Platform-funded coupon:* Platform absorbs the discount from its commission/marketing budget so instructor earnings remain protected.
- **Payment Gateway Fees:** Explicitly recorded in the ledger; configurable policy determines whether gateway fees are borne by the platform or shared proportionally (documented assumption: borne by platform out of commission in MVP unless confirmed otherwise).
- **Academy Revenue:** Settled to the **Academy Workspace Ledger**. Internal compensation between an Academy and its employed/contracted instructors is handled by the Academy in MVP, with optional automated sub-split tracking in Version 1.1.
- **Holding Period (Refund Escrow):** Net earnings remain `PENDING` for a configurable holding window (e.g., 7–14 days post-purchase for self-paced, or post-first-session/milestone for cohorts) before transitioning to `AVAILABLE` for payout.

### 9.3 Refund Policy Framework (Configurable)

- **Self-Paced Offerings:** Eligible within configurable window (e.g., 7 days) AND below a configurable consumption threshold (e.g., < 20% lessons completed, no certificate issued).
- **Live Cohort / Group Offerings:** Full refund if cancelled before a configurable cutoff prior to start date (e.g., 48 hours before first session); partial or policy-reviewed refund thereafter; automatic full refund if the instructor/academy cancels the offering.
- **One-to-One Private Lessons:** Free cancellation/reschedule up to a configurable notice window (e.g., 24 hours before session); late cancellations/no-shows follow workspace/platform policy.

---

## 10. Feature Inventory & MVP Strategy

Every feature is classified into **MVP**, **Version 1.1**, or **Future** to avoid overbuilding on day one while guaranteeing a genuinely usable multi-instructor LMS.

| Domain | Feature | Classification | Rationale |
| :--- | :--- | :---: | :--- |
| **Auth & Roles** | Email/password auth, multi-role user accounts, RBAC middleware | **MVP** | Core security foundation. |
| **Auth & Roles** | Social OAuth (Google) + 2FA for Admins/Finance | **Version 1.1** | Improves UX & admin security post-MVP. |
| **Workspaces** | Individual Instructor Workspace + onboarding & moderation approval | **MVP** | Core supply side. |
| **Workspaces** | Academy Workspace + Owner + Staff/Instructor invitations & scoped roles | **MVP** | Key differentiator in product vision. |
| **Workspaces** | Custom academy domains & white-label branding | **Future** | Enterprise expansion. |
| **Course Builder** | Modules, recorded video lessons, text lessons, downloadable resources | **MVP** | Core curriculum authoring. |
| **Course Builder** | Course versioning & reusable question banks | **Version 1.1** | Enhances mature catalog maintenance. |
| **Offerings** | Multi-offering per course: Self-Paced, Cohort, Fixed Group, 1-on-1, Hybrid | **MVP** | Core architectural differentiator. |
| **Offerings** | Configurable `maxCapacity`, pricing, enrollment windows, atomic seat limits | **MVP** | Prevents hard-coded limits & overbooking. |
| **Offerings** | Waitlists & automated seat-release notifications | **Version 1.1** | Captures overflow demand. |
| **Scheduling** | Recurring & ad-hoc live sessions, UTC/local timezone display | **MVP** | Required for live cohorts/groups. |
| **Scheduling** | Instructor availability calendar & 1-on-1 slot booking with conflict check | **MVP** | Required for private lessons. |
| **Scheduling** | External calendar two-way sync (Google Calendar / Outlook iCal) | **Version 1.1** | Reduces manual schedule sync. |
| **Marketplace** | Public catalog, search, filters (category, format, price, level), course & offering detail pages | **MVP** | Required for student acquisition. |
| **Marketplace** | Public Instructor & Academy profile pages | **MVP** | Builds learner trust. |
| **Marketplace** | Verified student reviews & ratings | **Version 1.1** | Social proof after initial completions. |
| **Marketplace** | Personalized course recommendations | **Future** | Requires behavioral dataset. |
| **Enrollment & Billing** | Checkout with real payment gateway adapter, seat holds, receipts | **MVP** | Core monetization flow. |
| **Enrollment & Billing** | Promotional discount coupons (percentage & fixed) | **MVP** | Essential launch marketing tool. |
| **Enrollment & Billing** | Refund requests & Finance Admin refund processing | **MVP** | Mandatory for real commerce. |
| **Enrollment & Billing** | Multi-currency localized pricing & automated tax/VAT engine | **Future** | Global expansion stage. |
| **Enrollment & Billing** | Academy SaaS subscription tiers & Student Self-Paced Pass | **Future** | Secondary monetization models. |
| **Payouts & Ledger** | Commission calculation, pending/available ledger, Finance Admin payout approval | **MVP** | Core marketplace financial integrity. |
| **Payouts & Ledger** | Automated split payouts (Stripe Connect / local payout rails) & Academy-to-Instructor sub-splits | **Version 1.1** | Automates manual payout operations. |
| **Learning** | Student dashboard, secure recorded video playback, progress tracking | **MVP** | Core student experience. |
| **Learning** | Live session join links (external meeting URL/provider adapter), attendance roster, recording attachment | **MVP** | Enables live & hybrid delivery without building WebRTC from scratch. |
| **Learning** | Native embedded WebRTC classroom & interactive whiteboard | **Future** | High infrastructure complexity; external adapters suffice initially. |
| **Assessments** | Objective quizzes (MCQ/True-False) + Assignments (upload/text + instructor grading) | **MVP** | Core educational accountability. |
| **Assessments** | Completion certificates with unique verification URL | **MVP** | High learner value for all formats. |
| **Assessments** | Proctored exams, plagiarism checks, peer-reviewed assignments | **Future** | Advanced academic features. |
| **Communication** | Offering announcements, lesson Q&A discussions, in-app & email notifications | **MVP** | Essential classroom communication. |
| **Communication** | Real-time 1-on-1 chat & community forums | **Version 1.1** | Deeper engagement post-launch. |
| **Moderation & Admin** | Instructor, Academy & Course review queues; report handling; Super Admin & Finance Admin consoles | **MVP** | Marketplace governance & safety. |
| **Analytics** | Essential dashboards (Student progress, Instructor/Academy enrollments & revenue, Platform GMV) | **MVP** | Operational visibility. |
| **Analytics** | Cohort retention funnels, video drop-off heatmaps, CSV/BI exports | **Version 1.1** | Data-driven optimization. |
| **Mobile** | Responsive web app (PWA-ready) | **MVP** | Covers mobile learners immediately. |
| **Mobile** | Native iOS & Android apps with offline video download | **Future** | Post-PMF expansion. |

---

## 11. Phased Release Roadmap

- **Release 1 — MVP (Phases 01–20 Core Scope):** Complete multi-instructor & academy LMS with all 5 delivery models, configurable capacities, scheduling & 1-on-1 booking, marketplace discovery, real payment/refund/commission ledger, learning environment, live classroom links & attendance, quizzes/assignments/certificates, moderation, and core analytics.
- **Release 2 — Version 1.1 (Growth & Operational Polish):** Waitlists, verified reviews & ratings, Google/Outlook calendar sync, OAuth/2FA, automated payout rails & academy-to-instructor sub-splits, direct messaging, reusable question banks, and advanced analytics exports.
- **Release 3 — Future (Scale & Ecosystem):** Academy SaaS subscription tiers, student self-paced subscription pass, multi-currency/tax engine, custom academy white-label domains, native embedded live classroom, proctored assessments, and native mobile apps.

---

## 12. Risks, Constraints & Documented Business Assumptions

### 12.1 Key Risks & Mitigations

| Risk | Impact | Mitigation |
| :--- | :--- | :--- |
| **Overbooking Live Seats / Double-Booked 1-on-1 Slots** | High — broken learner trust & forced refunds. | Use PostgreSQL row-level locking / atomic transactions and unique constraint checks on slot bookings + short-lived checkout seat holds. |
| **Scope Creep Across 5 Delivery Models** | High — delayed MVP launch. | Keep shared abstractions (`Course` → `Offering` → `Session`) clean; reuse external live meeting links in MVP instead of building custom WebRTC. |
| **Multi-Tenant Data Leakage** | Critical — security & privacy breach. | Enforce workspace membership & permission checks in a centralized authorization layer on every query and mutation, backed by automated authorization tests. |
| **Payment & Refund Ledger Drift** | High — financial loss & instructor disputes. | Treat financial records as an append-only ledger with idempotent webhook handling and mandatory holding periods before payout. |
| **Video Hosting Cost & Piracy** | Medium — margin erosion. | Use S3-compatible storage / managed video provider with authenticated, short-lived signed URLs and upload size/format validation. |

### 12.2 Documented Business Assumptions (Unconfirmed Policies)

The following items are **assumptions** used for system design and must remain configurable rather than hard-coded until confirmed by business stakeholders:

1. **Primary Currency & Geography:** Default marketplace currency (e.g., USD or BDT) and primary launch region are not yet confirmed; schema will store ISO currency codes and integer minor units (e.g., cents/poisha) to avoid floating-point errors.
2. **Payment Gateway Selection:** Specific provider (e.g., Stripe, SSLCommerz, Paddle, or regional gateway) is pending confirmation; architecture will use a pluggable Payment Provider interface.
3. **Commission Rate:** Default platform commission percentage (assumed configurable, e.g., 15%–20%) and whether Academy workspaces receive a different default rate.
4. **Gateway Fee Allocation:** Assumed borne by the platform out of its commission in MVP unless confirmed otherwise.
5. **Refund Eligibility Windows:** Assumed 7 days / <20% progress for Self-Paced, 48 hours pre-start for Cohorts/Groups, and 24 hours pre-session for 1-on-1.
6. **Payout Holding Period & Minimum Threshold:** Assumed 7–14 days post-transaction/session and a configurable minimum payout threshold.
7. **Live Video Provider:** Assumed external meeting links (Zoom / Google Meet / Jitsi / LiveKit adapter) in MVP rather than proprietary WebRTC infrastructure.

---

## 13. Acceptance Criteria (Phase 01)

- [x] Product vision, business objectives, and executive summary clearly defined for **Qudraty LMS**.
- [x] All 8 user roles and multi-role capability documented with detailed personas.
- [x] All 17 required business and functional domains analyzed thoroughly.
- [x] All 5 course delivery models (Self-Paced, Cohort, Fixed Group, 1-on-1, Hybrid) and configurable capacity rules defined without hard-coded limits.
- [x] Clear architectural distinction between Workspace, Course, Course Offering, and Session established.
- [x] Business model, revenue flows, commissions, refunds, and discounts evaluated with explicit documentation of unconfirmed assumptions.
- [x] Every feature explicitly classified into **MVP**, **Version 1.1**, or **Future**.
- [x] Non-functional requirements, risks, and mitigations documented.
- [x] Zero application code created in Phase 01.
- [x] Saved to `docs/PRODUCT_REQUIREMENTS.md`.
