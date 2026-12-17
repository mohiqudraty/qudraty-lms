# Qudraty LMS — Domain Model & Business Logic

- **Document Version:** 1.0
- **Status:** Draft — Pending Stakeholder Review
- **Phase:** Phase 04 — Domain Mapping & Business Logic
- **Product Name:** Qudraty LMS
- **Depends On:** `docs/PRODUCT_REQUIREMENTS.md`, `docs/USER_ROLES_AND_PERMISSIONS.md`, `docs/USER_JOURNEYS.md`, `docs/PROTOTYPE_REVIEW.md`
- **Last Updated:** 2026-12-17

---

## 1. Bounded Contexts Overview

Qudraty LMS is structured as a **Modular Monolith** organized around nine cohesive domain bounded contexts. Each context owns its invariants and communicates through explicit service interfaces:

1. **Identity & Tenancy:** `User`, `Workspace` (`Individual Instructor Workspace` | `Academy`), `AcademyMembership`, platform roles.
2. **Catalog & Curriculum:** `CourseCategory`, `Course`, `CourseSection`, `Lesson`, media references.
3. **Offerings & Capacity:** `CourseOffering`, `Cohort`, capacity limits, enrollment windows.
4. **Scheduling & Availability:** `Session`, `InstructorAvailability`, `BookingSlot`, recurrence rules, conflict detection.
5. **Enrollment & Waitlist:** `Enrollment`, `SeatReservation` (checkout hold), `Waitlist`.
6. **Billing & Immutable Ledger:** `Payment`, `Refund`, `Commission`, `LedgerEntry`, `InstructorPayout` (workspace payout).
7. **Learning & Attendance:** `LessonProgress`, `Attendance`, live session lobby links & recordings.
8. **Assessment & Certification:** `Assignment`, `Quiz`, submissions, grades, `Certificate`.
9. **Moderation & Audit:** Review queues, content reports, immutable audit logs.

---

## 2. Domain Glossary (23 Core Concepts)

| # | Concept | Precise Domain Definition | Ownership / Key Invariants |
| :-: | :--- | :--- | :--- |
| 1 | **User** | A single authenticated person on Qudraty LMS with unique email, credentials, profile, and timezone (`IANA` string). | May hold multiple roles concurrently (Student + Instructor + Academy Staff + Admin). |
| 2 | **Individual Instructor Workspace** | A single-owner `Workspace` (`type = INDIVIDUAL`) automatically provisioned when a User's instructor application is approved. | Owned by 1 User; owns that instructor's independent courses, offerings, and financial ledger. |
| 3 | **Academy** | A multi-member `Workspace` (`type = ACADEMY`) representing a training institute with its own brand, catalog, staff, instructors, and ledger. | Owned by 1 `Academy Owner`; isolates all academy courses, offerings, rosters, and revenue. |
| 4 | **Academy Membership** | The association linking a `User` to an `Academy` with a workspace role (`ACADEMY_OWNER`, `ACADEMY_ADMIN`, `ACADEMY_INSTRUCTOR`, `ACADEMY_STAFF`) and granular permission flags. | Unique per `(academyId, userId)`; revoking membership immediately revokes workspace access without deleting historical teaching/audit records. |
| 5 | **Course** | The reusable academic curriculum blueprint: title, slug, description, category, level, language, outcomes, sections, lessons, and baseline assessments. | Owned by exactly one `Workspace`. Not directly purchasable—students always enroll in a `CourseOffering`. |
| 6 | **Course Category** | Hierarchical taxonomy node (category/subcategory) organizing marketplace discovery. | Managed by Super Admin; courses reference one primary category and optional tags. |
| 7 | **Course Section** | An ordered structural grouping (module/chapter) inside a `Course` containing ordered `Lesson` items. | Belongs to 1 `Course`; ordered by `position`. |
| 8 | **Lesson** | An atomic unit of learning content inside a `CourseSection` (`VIDEO`, `TEXT`, `RESOURCE`, `QUIZ_REF`, `ASSIGNMENT_REF`). | Belongs to 1 `CourseSection`; may be marked `isFreePreview = true` for public discovery; private media requires active enrollment. |
| 9 | **Course Offering** | A specific commercial and operational launch of a `Course`, specifying delivery mode, assigned instructor(s), pricing, currency, configurable capacity, enrollment window, start/end dates, and schedule rules. | Belongs to 1 `Course` and inherits its `workspaceId`. One `Course` can have many simultaneous or historical Offerings. |
| 10 | **Cohort** | The structured batch/term metadata attached to a time-bound `CourseOffering` (e.g., `"Winter 2027 Batch A"`), tracking batch dates, cohort pacing/unlock rules, minimum viable enrollment threshold, and cohort-level capacity. | 1-to-1 extension of Cohort/Group/Hybrid offerings; null for Self-Paced and 1-on-1 offerings. |
| 11 | **Session** | A concrete scheduled live event (group class, cohort workshop, hybrid clinic, or booked 1-on-1 appointment) with UTC `startsAt`/`endsAt`, instructor, meeting provider link, optional recording URL, and session status. | Belongs to 1 `CourseOffering` (and optionally 1 `BookingSlot` for 1-on-1). Never overlaps another active `Session` for the same instructor across any workspace. |
| 12 | **Instructor Availability** | Recurring weekly availability windows and date-specific overrides/blackouts defined by an instructor (`userId`) in their IANA timezone for One-to-One offerings. | Owned by the instructor `User`; evaluated globally across all workspaces to compute free `BookingSlot` candidates. |
| 13 | **Booking Slot** | A discrete, bookable time window (e.g., 60 min) derived from `InstructorAvailability` for a `ONE_TO_ONE` offering, transitioning from `OPEN` → `HELD` → `BOOKED` (linked to a `Session` and `Enrollment`). | Hard capacity = `1` learner per slot; atomic DB constraint prevents double-booking. |
| 14 | **Enrollment** | The formal contract granting a Student (`userId`) access to a specific `CourseOffering`, tracking status, seat allocation, progress, attendance summary, and completion. | Unique active enrollment per `(studentId, offeringId)` for Self-Paced/Cohort/Group/Hybrid; 1-on-1 allows multiple session packs/bookings. |
| 15 | **Waitlist** | An ordered FIFO queue (`WaitlistEntry`) of Students waiting for a seat in a full `CourseOffering` (`maxCapacity` reached). | Unique active entry per `(studentId, offeringId)`; when a seat opens, top entry receives a timed claim offer. |
| 16 | **Payment** | An immutable financial transaction record capturing a student's checkout charge (gross amount, discount, coupon reference, currency, gateway provider ID, idempotency key, status). | Stored in integer minor units (e.g., cents/poisha); linked to an `Enrollment` and never hard-deleted. |
| 17 | **Refund** | An immutable financial reversal record linked to a completed `Payment`, capturing full or partial refund amount, reason, policy eligibility snapshot, actor (`Finance Admin`), and gateway refund ID. | Generates offsetting negative ledger entries; cannot exceed original captured payment amount. |
| 18 | **Commission** | The calculated platform fee split derived from a captured `Payment` using the effective commission rate snapshot (platform default or workspace override) and discount funding attribution. | Snapshotted at transaction time so future rate changes never retroactively alter past financials. |
| 19 | **Instructor Payout** | A disbursement batch (`WorkspacePayout`) settling `AVAILABLE` net earnings from a Workspace's ledger (Individual Instructor or Academy) to its verified payout account, approved by Finance Admin. | Only draws from `AVAILABLE` (post-escrow) balance; generates an immutable `PAYOUT_DEBIT` ledger entry. |
| 20 | **Assignment** | A graded coursework item attached to a `Course` or `CourseOffering` with instructions, optional due date, max score, rubric, and student submissions (`AssignmentSubmission`). | Instructor grades submissions with score + written feedback; contributes to completion criteria. |
| 21 | **Quiz** | A structured assessment (`MCQ_SINGLE`, `MCQ_MULTI`, `TRUE_FALSE`, `SHORT_ANSWER`) with passing score, attempt limit, optional time limit, and `QuizAttempt` records. | Objective questions auto-grade immediately; subjective answers queue for instructor grading. |
| 22 | **Certificate** | A verifiable credential issued to a Student upon satisfying an Offering's completion rules (lessons + attendance + passing assessments), containing a globally unique `verificationCode`. | Immutable once issued (snapshot of student name, course title, instructor/academy, issue date); publicly verifiable. |
| 23 | **Attendance** | A per-student, per-`Session` presence record (`PRESENT`, `LATE`, `ABSENT`, `EXCUSED`) captured via live-join timestamp and/or confirmed by the instructor/authorized academy staff. | Unique per `(sessionId, enrollmentId)`; feeds into live/hybrid certificate eligibility. |

---

## 3. Entity Relationship Map

```mermaid
erDiagram
    USER ||--o{ ACADEMY_MEMBERSHIP : "joins"
    USER ||--o| WORKSPACE : "owns (Individual or Academy)"
    WORKSPACE ||--o{ ACADEMY_MEMBERSHIP : "has members"
    WORKSPACE ||--o{ COURSE : "owns"
    COURSE_CATEGORY ||--o{ COURSE : "categorizes"

    COURSE ||--o{ COURSE_SECTION : "contains"
    COURSE_SECTION ||--o{ LESSON : "contains"
    COURSE ||--o{ COURSE_OFFERING : "launched as"
    COURSE ||--o{ ASSIGNMENT : "defines"
    COURSE ||--o{ QUIZ : "defines"

    COURSE_OFFERING ||--o| COHORT : "optional batch metadata"
    COURSE_OFFERING ||--o{ SESSION : "schedules"
    COURSE_OFFERING ||--o{ ENROLLMENT : "admits"
    COURSE_OFFERING ||--o{ WAITLIST : "queues"

    USER ||--o{ INSTRUCTOR_AVAILABILITY : "configures"
    INSTRUCTOR_AVAILABILITY ||--o{ BOOKING_SLOT : "generates"
    BOOKING_SLOT ||--o| SESSION : "materializes into"

    USER ||--o{ ENROLLMENT : "enrolls as student"
    ENROLLMENT ||--o{ PAYMENT : "funded by"
    PAYMENT ||--o{ REFUND : "reversed by"
    PAYMENT ||--|| COMMISSION : "calculates"
    WORKSPACE ||--o{ LEDGER_ENTRY : "tracks balance"
    WORKSPACE ||--o{ INSTRUCTOR_PAYOUT : "receives"

    ENROLLMENT ||--o{ ATTENDANCE : "records"
    SESSION ||--o{ ATTENDANCE : "tracks"
    ENROLLMENT ||--o| CERTIFICATE : "earns"
```

### Concrete Example: Same Course, Five Simultaneous Offerings

- **Course:** `English Speaking Masterclass` (owned by `Workspace: Tariq Rahman Studio`)
  - **Offering A (`GROUP_LIVE`, `maxCapacity = 8`):** *Small Group Intensive*, `Cohort` attached, 16 recurring `Session` rows (Tue/Thu 19:00 UTC+6).
  - **Offering B (`GROUP_LIVE`, `maxCapacity = 50`):** *Large Group Live Batch*, `Cohort` attached, 8 recurring `Session` rows (Sat 15:00 UTC+6).
  - **Offering C (`ONE_TO_ONE`, `maxCapacity = 1` per slot):** *Private Coaching*, no `Cohort`, students book `BookingSlot` rows generated from Tariq's `InstructorAvailability` → creates 1-on-1 `Session`.
  - **Offering D (`SELF_PACED`, `maxCapacity = null`):** *Recorded Track*, no `Cohort`, no live `Session`, rolling immediate access.
  - **Offering E (`HYBRID`, `maxCapacity = 20`):** *Recorded + Weekly Speaking Clinic*, `Cohort` attached, recorded `Lesson` progress + 8 weekly live `Session` clinics.

---

## 4. Essential Modeling Rules

### 4.1 Course vs. Offering Separation
- **Curriculum Immutability Guard:** Editing a `Course`'s title/lessons updates future learners, while `Enrollment` and `Certificate` records snapshot critical metadata (`courseTitleSnapshot`, `offeringLabelSnapshot`) so historical records never corrupt.
- **Commercial Independence:** Pricing, currency, discounts, capacity, assigned instructor, enrollment open/close dates, and refund tier belong strictly to `CourseOffering`—never to `Course`.
- **Multi-Offering Concurrency:** One `Course` may have unlimited `DRAFT`, `OPEN`, `IN_PROGRESS`, and `COMPLETED` Offerings concurrently, taught by the same or different instructors (within an Academy).

### 4.2 Cohort-Level vs. Session-Level Capacity

| Level | Where Enforced | Use Case | Enforcement Rule |
| :--- | :--- | :--- | :--- |
| **Offering / Cohort Capacity (`offering.maxCapacity`)** | At enrollment & checkout hold creation | `COHORT`, `GROUP_LIVE` (e.g., 8 or 50 seats), `HYBRID` (e.g., 20 seats), optional cap on `SELF_PACED` | `activeEnrollments + unexpiredSeatHolds <= offering.maxCapacity`. Enforced inside a PostgreSQL transaction locking the `CourseOffering` row (`SELECT ... FOR UPDATE`). |
| **Session / Slot Capacity (`session.maxCapacity`)** | At 1-on-1 slot booking or optional per-session breakout cap | `ONE_TO_ONE` (`maxCapacity = 1` per `BookingSlot`/`Session`) | Atomic unique constraint on `(bookingSlotId)` for active bookings; prevents two students from booking the same slot simultaneously. |

- **No Hard-Coded Group Sizes:** Notice that "8-person group" and "50-person group" are **not** separate hard-coded delivery enums in the production domain—both are `deliveryMode = GROUP_LIVE` with configurable `maxCapacity = 8` and `maxCapacity = 50` (or any positive integer `>= 2`).
- **Full & Cancelled Offerings:**
  - When `activeEnrollments + activeHolds == maxCapacity`, offering transitions to `FULL` (accepting `Waitlist` entries if enabled).
  - If an enrollment cancels or a hold expires, available seats increase; if `Waitlist` is non-empty, capacity is reserved for the top waitlisted student before reopening publicly.
  - If an offering is `CANCELLED` by instructor/academy/admin, all active paid enrollments trigger automatic full-refund workflows and all future `Session` rows transition to `CANCELLED`.

### 4.3 Delivery Mode Rules Matrix

| Delivery Mode | `maxCapacity` Rule | `Cohort` Required? | Live `Session`s | Completion Criteria Inputs |
| :--- | :--- | :---: | :--- | :--- |
| **`SELF_PACED`** | `null` (unlimited) or optional integer `>= 1` | No | None | Required lessons + passing quiz/assignment score. |
| **`COHORT`** | Required integer `>= 2` | Yes (start/end dates, paced unlock) | Recurring & milestone live sessions | Required lessons + min live attendance % + passing assessments. |
| **`GROUP_LIVE`** | Required integer `>= 2` (e.g., 8, 50) | Yes (batch dates & schedule) | Fixed recurring group live sessions | Min live attendance % + optional assignments/quizzes. |
| **`ONE_TO_ONE`** | `1` per `BookingSlot` / `Session` | No | Student-booked individual slots from `InstructorAvailability` | Completed booked session(s) + optional instructor sign-off. |
| **`HYBRID`** | Required integer `>= 2` (bounded by live component) | Yes | Recorded async lessons + periodic live clinics | Required recorded lessons + min live attendance % + assessments. |

### 4.4 Scheduling, Time Zones & Conflict Detection
1. **UTC Storage, IANA Display:** Every `Session.startsAt`, `Session.endsAt`, and `BookingSlot` timestamp is persisted in **UTC** (`timestamptz`). Every `User` and `CourseOffering` stores an **IANA timezone** (e.g., `Asia/Dhaka`, `America/New_York`, `UTC`) for DST-safe display and recurrence expansion.
2. **One-Time vs. Recurring Sessions:**
   - Recurring schedules store a recurrence specification (`daysOfWeek`, `startTimeLocal`, `durationMinutes`, `timezone`, `occurrencesCount` or `untilDate`, `excludedDates`) and materialize concrete `Session` rows so individual dates can be rescheduled or cancelled without breaking the series.
   - One-time/ad-hoc sessions are inserted directly as individual `Session` rows.
3. **Global Instructor Conflict Detection:** Before saving any `Session` or confirming any `BookingSlot`, the Scheduling Service queries **all** active `Session` rows where `instructorId = X` across **all workspaces** (Individual + every Academy) for any interval overlap (`existing.startsAt < new.endsAt AND existing.endsAt > new.startsAt`). Overlapping schedules are rejected with a conflict error.
4. **Rescheduling & Cancellation:**
   - Instructor rescheduling a group/cohort session updates `startsAt`/`endsAt`, logs previous time, and notifies all enrolled students.
   - Student rescheduling/cancelling a 1-on-1 booking is allowed only if `now <= session.startsAt - rescheduleNoticeHours` (configurable default: 24h) and the new slot passes global conflict checks.

---

## 5. Business Rule Catalogue

| Rule ID | Category | Rule Statement & Enforcement |
| :--- | :--- | :--- |
| **BR-01** | **Enrollment Eligibility** | A Student may enroll only if: (a) parent `Course.status == PUBLISHED`, (b) `Offering.status == OPEN_FOR_ENROLLMENT`, (c) `now` is within `[enrollmentOpensAt, enrollmentClosesAt]`, (d) no existing `ACTIVE` or `PENDING_PAYMENT` enrollment exists for `(studentId, offeringId)` (except multi-session 1-on-1 packs), and (e) student is not the offering's own instructor. |
| **BR-02** | **Seat Reservation Expiry** | Initiating checkout for a capacity-limited offering creates a `PENDING_PAYMENT` enrollment with `holdExpiresAt = now + 15 minutes` (configurable). If payment does not succeed before expiry, a cleanup job (and inline expiry check on next checkout) transitions the enrollment to `EXPIRED` and releases the seat. |
| **BR-03** | **Atomic Capacity Enforcement** | Seat checks and reservations run inside a serializable/row-locked PostgreSQL transaction (`SELECT ... FOR UPDATE` on `CourseOffering` or `BookingSlot`). Under concurrent checkouts for the last seat, exactly one succeeds and others fail cleanly with `CAPACITY_EXHAUSTED`. |
| **BR-04** | **Waitlist Promotion** | When a seat opens on a `FULL` offering with `waitlistEnabled = true`, the earliest `WAITING` `WaitlistEntry` (FIFO) transitions to `OFFERED` with a configurable claim window (e.g., 24 hours) and holds 1 seat. If unclaimed when expired, it marks `EXPIRED` and promotes the next entry. |
| **BR-05** | **Cancellation Policies** | **Student cancellation:** Allowed within policy window (Cohort/Group: e.g., ≥48h pre-start; 1-on-1: ≥24h pre-session). **Instructor/Academy cancellation of an Offering:** Allowed prior to completion; triggers mandatory reason logging, cancels future sessions, and queues full refunds for all active paid enrollments. |
| **BR-06** | **Refund Eligibility** | Evaluated per delivery mode at request time: (a) `SELF_PACED`: within `N` days (default 7) AND progress `< 20%` AND no `Certificate` issued; (b) `COHORT`/`GROUP_LIVE`/`HYBRID`: full refund before pre-start cutoff, partial/admin-reviewed thereafter; (c) `ONE_TO_ONE`: full refund if cancelled before notice window. All actual refund executions require `Finance Admin` approval (or automatic system rule on instructor cancellation). |
| **BR-07** | **Access After Enrollment** | Access to private videos, downloadable resources, live join links, and assessments is granted **only** when `Enrollment.status IN ('ACTIVE', 'COMPLETED')`. Transitioning to `REFUNDED`, `CANCELLED`, or `EXPIRED` immediately revokes access on the next request. Archiving a `Course` preserves access for existing `ACTIVE`/`COMPLETED` students. |
| **BR-08** | **Course Publication & Approval** | A `Course` must have ≥1 `CourseSection`, ≥1 `Lesson`, valid category, and non-empty outcomes before transitioning `DRAFT → IN_REVIEW`. Only a `Course Moderator` or `Super Admin` can approve (`IN_REVIEW → APPROVED`). Offerings of a `DRAFT` or `IN_REVIEW` course may be prepared as `DRAFT` but **cannot** become `OPEN_FOR_ENROLLMENT` until the parent `Course` is `PUBLISHED`. |
| **BR-09** | **Individual Instructor Ownership** | Courses and offerings created inside an `Individual Instructor Workspace` are owned exclusively by that workspace. Only that instructor (or platform moderators/admins for governance) can edit, publish, or request payouts from its ledger. |
| **BR-10** | **Academy Ownership & Assignment** | Courses and offerings created inside an `Academy` belong to the `Academy Workspace`—not to an individual `Academy Instructor`. If an Academy Instructor leaves the academy, the academy retains course ownership and may reassign another instructor to future sessions/offerings. |
| **BR-11** | **Financial Record Immutability** | `Payment`, `Refund`, `Commission`, and `LedgerEntry` rows are **append-only**. Application code must never `UPDATE` monetary amounts or `DELETE` financial rows. Corrections, refunds, and payouts are recorded exclusively as new offsetting `LedgerEntry` rows (`CREDIT`, `COMMISSION_DEBIT`, `REFUND_REVERSAL`, `PAYOUT_DEBIT`). |
| **BR-12** | **Monetary Precision & Commission Snapshot** | All monetary amounts are stored as **integers in minor currency units** (e.g., USD cents) plus ISO-4217 currency code. Commission rate and discount funding source (`PLATFORM` vs. `WORKSPACE`) are snapshotted onto `Commission` at payment capture time. |
| **BR-13** | **Escrow Holding Period** | Captured net workspace earnings enter `PENDING` balance for a configurable holding period (e.g., 7–14 days post-payment or post-first-session) before transitioning to `AVAILABLE` for payout. Refunds deduct from `PENDING` first (or create a negative carry-forward balance if already settled). |
| **BR-14** | **Idempotent Webhooks** | Every payment gateway webhook and payout disbursement is keyed by `(provider, externalEventId)` / `idempotencyKey` so duplicate webhook deliveries never double-activate enrollments or double-credit ledgers. |

---

## 6. State Transition Diagrams

### 6.1 Course Offering Lifecycle

```mermaid
stateDiagram-v2
    [*] --> DRAFT : Create Offering
    DRAFT --> SCHEDULED : Configure Price, Capacity & Dates (Course Published)
    SCHEDULED --> OPEN_FOR_ENROLLMENT : Enrollment Window Opens
    DRAFT --> OPEN_FOR_ENROLLMENT : Publish Immediately (Course Published)
    OPEN_FOR_ENROLLMENT --> FULL : Active + Holds == maxCapacity
    FULL --> OPEN_FOR_ENROLLMENT : Seat Released & Waitlist Empty
    OPEN_FOR_ENROLLMENT --> IN_PROGRESS : Start Date Reached
    FULL --> IN_PROGRESS : Start Date Reached
    IN_PROGRESS --> COMPLETED : End Date & Final Session Passed
    OPEN_FOR_ENROLLMENT --> CANCELLED : Cancelled by Workspace / Admin
    SCHEDULED --> CANCELLED : Cancelled Before Launch
    IN_PROGRESS --> CANCELLED : Emergency Cancellation (Triggers Refunds)
    COMPLETED --> ARCHIVED : Archive Historical Offering
    CANCELLED --> ARCHIVED : Archive Cancelled Offering
```

### 6.2 Enrollment & Waitlist Lifecycle

```mermaid
stateDiagram-v2
    [*] --> WAITLISTED : Offering FULL (Join Waitlist)
    WAITLISTED --> WAITLIST_OFFERED : Seat Opened (24h Claim Window)
    WAITLIST_OFFERED --> PENDING_PAYMENT : Student Claims Seat (15m Hold)
    WAITLIST_OFFERED --> EXPIRED : Claim Window Elapsed

    [*] --> PENDING_PAYMENT : Select Open Offering / Slot (15m Hold)
    PENDING_PAYMENT --> EXPIRED : Hold TTL Elapsed Without Payment
    PENDING_PAYMENT --> ACTIVE : Payment Succeeded (or Free Offering)

    ACTIVE --> COMPLETED : Completion Criteria Met (Certificate Eligible)
    ACTIVE --> CANCELLED : Student / Workspace Cancelled (Unpaid or Non-Refundable)
    ACTIVE --> REFUND_REQUESTED : Student Requests Refund
    REFUND_REQUESTED --> REFUNDED : Finance Approves & Gateway Refunds
    REFUND_REQUESTED --> ACTIVE : Refund Denied (Outside Policy)
```

### 6.3 Payment, Refund & Ledger Settlement Lifecycle

```mermaid
stateDiagram-v2
    [*] --> INITIATED : Checkout Session Created
    INITIATED --> CAPTURED : Gateway Webhook payment.succeeded
    INITIATED --> FAILED : Gateway Declined / Timed Out
    CAPTURED --> ESCROW_PENDING : Append Ledger CREDIT + COMMISSION_DEBIT
    ESCROW_PENDING --> AVAILABLE_FOR_PAYOUT : Holding Window Elapsed
    ESCROW_PENDING --> REFUNDED : Refund Executed (Append REFUND_REVERSAL)
    AVAILABLE_FOR_PAYOUT --> PAYOUT_REQUESTED : Workspace Requests Payout
    PAYOUT_REQUESTED --> PAID_OUT : Finance Approves & Settles (Append PAYOUT_DEBIT)
    AVAILABLE_FOR_PAYOUT --> PARTIALLY_REFUNDED : Partial Refund Approved
```

### 6.4 Scheduling & 1-on-1 Booking Lifecycle

```mermaid
stateDiagram-v2
    [*] --> OPEN : Generated from InstructorAvailability
    OPEN --> HELD : Student Initiates 1-on-1 Checkout (15m Lock)
    HELD --> OPEN : Checkout Expired / Cancelled
    HELD --> SCHEDULED : Payment Confirmed (Session Created)

    [*] --> SCHEDULED : Group / Cohort / Hybrid Session Generated
    SCHEDULED --> RESCHEDULED : Instructor or Eligible Student Reschedules (Conflict Checked)
    RESCHEDULED --> SCHEDULED : Updated UTC Time Confirmed
    SCHEDULED --> LIVE : Session Start Time Reached
    LIVE --> COMPLETED : Session Ended (Attendance & Recording Attached)
    SCHEDULED --> CANCELLED : Cancelled (Notify Participants)
```

---

## 7. Contradictions Between Phase 03 Prototype & Intended Business Rules

Reviewing `prototype/` against this Domain Model surfaces **8 intentional prototype shortcuts** that **must not** carry over into production (Phases 06–20):

| # | Area | Phase 03 Prototype Behavior | Production Domain Rule (Required Fix) |
| :-: | :--- | :--- | :--- |
| 1 | **Delivery Format Enum** | Prototype uses separate `SMALL_GROUP` and `LARGE_GROUP` enum values alongside `maxCapacity`. | Unify into `GROUP_LIVE` with configurable `maxCapacity >= 2` (e.g., 8 or 50). Keep `DeliveryMode` strictly to 5 canonical modes: `SELF_PACED`, `COHORT`, `GROUP_LIVE`, `ONE_TO_ONE`, `HYBRID`. |
| 2 | **Offering Publish Gate** | Prototype lets an instructor click "Publish Offering" on a `DRAFT` course immediately. | **BR-08:** Offerings may be saved as `DRAFT` while the parent `Course` is `DRAFT`/`IN_REVIEW`, but cannot transition to `OPEN_FOR_ENROLLMENT` until `Course.status == PUBLISHED`. |
| 3 | **Schedule Modeling** | Prototype stores `scheduleSummary` as a free-text string (e.g., `"Tue & Thu · 20:00 UTC+6"`). | Store structured recurrence rules and materialize concrete `Session` rows in UTC with IANA timezone metadata. |
| 4 | **Seat Holds & Concurrency** | Prototype increments `enrolledCount` directly in React state on click with no `PENDING_PAYMENT` state. | **BR-02 & BR-03:** Create `PENDING_PAYMENT` enrollment + 15-minute `holdExpiresAt` inside a row-locked PostgreSQL transaction; promote to `ACTIVE` only on verified payment webhook. |
| 5 | **Cohort Metadata** | Prototype omits a dedicated `Cohort` entity, folding dates onto `CourseOffering`. | Model `Cohort` cleanly for time-bound offerings (`COHORT`, `GROUP_LIVE`, `HYBRID`) to support batch labels, pacing rules, and minimum enrollment thresholds. |
| 6 | **Global Conflict Check** | Prototype allows adding overlapping 1-on-1 availability slots without checking live group sessions or other workspaces. | Enforce global cross-workspace interval overlap checks for `instructorId` on every `Session` and `BookingSlot` write. |
| 7 | **Financial Ledger Mutability** | Prototype models `PaymentLedgerItem` as a single row whose `status` flips from `PENDING_ESCROW` to `PAID_OUT`. | **BR-11:** Use immutable append-only `LedgerEntry` rows (credits, commission debits, refund reversals, payout debits) and store amounts in integer minor units instead of floating-point USD. |
| 8 | **Waitlist Support** | Prototype has no Waitlist flow when an offering reaches `maxCapacity`. | Support `WaitlistEntry` FIFO queue and timed promotion (`BR-04`) when capacity is exhausted. |
