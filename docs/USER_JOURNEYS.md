# Qudraty LMS — User Journeys & Core Operational Flows

- **Document Version:** 1.0
- **Status:** Draft — Pending Stakeholder Review
- **Phase:** Phase 02 — User Roles & User Journey Mapping
- **Product Name:** Qudraty LMS
- **Depends On:** `docs/PRODUCT_REQUIREMENTS.md`, `docs/USER_ROLES_AND_PERMISSIONS.md`
- **Last Updated:** 2026-12-17

---

## 1. End-to-End User Journeys

### 1.1 Student Journey (Discovery to Certificate)

Covers: **Discover platform → Register → Browse categories → Search instructors → View course details → Compare course offerings → Enroll or book → Complete payment → Access course → Attend classes → Complete assignments → Earn certificate.**

```mermaid
flowchart LR
    S1["1. Discover Platform<br/>(Guest Landing)"] --> S2["2. Browse Categories &<br/>Search Instructors"]
    S2 --> S3["3. View Course Details<br/>(Syllabus, Outcomes, Preview)"]
    S3 --> S4["4. Compare Offerings<br/>(Self-Paced / 8-Seat / 50-Seat / 1-on-1 / Hybrid)"]
    S4 --> S5{"Logged In?"}
    S5 -- "No" --> S6["5. Register / Login<br/>(Student Role Assigned)"]
    S5 -- "Yes" --> S7["6. Select Offering<br/>(+ Pick Slot if 1-on-1)"]
    S6 --> S7
    S7 --> S8["7. Seat Hold &<br/>Complete Payment / Coupon"]
    S8 --> S9["8. Access Student Dashboard<br/>& Enrolled Course"]
    S9 --> S10["9. Watch Recorded Lessons &<br/>Attend Live Classes"]
    S10 --> S11["10. Complete Quizzes &<br/>Submit Assignments"]
    S11 --> S12{"Completion Criteria Met?"}
    S12 -- "Yes" --> S13["11. Earn Verifiable<br/>Certificate"]
    S12 -- "No" --> S10
```

| Stage | User Actions | System Behavior & Guardrails |
| :--- | :--- | :--- |
| **Discover & Browse** | Guest lands on marketplace, filters by category, delivery format, price, level, language, or searches instructors/academies. | Returns only `PUBLISHED` courses with active public offerings; shows timezone-aware dates and live remaining seat counts. |
| **Compare Offerings** | Views a single Course page (e.g., *English Speaking Masterclass*) and compares available Offerings side-by-side (Small Group 8 seats, Large Group 50 seats, 1-on-1, Self-Paced, Hybrid). | Displays shared curriculum once while highlighting offering-specific instructor, schedule, capacity, and price. |
| **Register & Enroll/Book** | Registers (if Guest), chooses an Offering (and picks available slot for 1-on-1), applies optional coupon. | Prevents duplicate active enrollment; creates atomic seat hold or 1-on-1 slot lock; redirects to checkout if paid (or activates immediately if free). |
| **Learn & Attend** | Watches protected recorded lessons, downloads resources, joins live sessions from Student Dashboard, asks Q&A. | Issues short-lived signed media URLs after verifying active enrollment; logs live attendance and tracks lesson progress. |
| **Assess & Certify** | Takes auto-graded quizzes, submits assignments for instructor grading, views feedback. | Evaluates offering completion rules (lessons + attendance + passing score); generates certificate with unique public verification URL. |

---

### 1.2 Individual Instructor Journey (Signup to Revenue)

Covers: **Register → Become an instructor → Complete profile → Create instructor workspace → Create course → Build curriculum → Create different offerings → Set group capacity → Configure scheduling → Publish course → Manage learners → Track revenue.**

```mermaid
flowchart LR
    I1["1. Register Account"] --> I2["2. Apply to Become<br/>Individual Instructor"]
    I2 --> I3["3. Complete Profile &<br/>Verification Details"]
    I3 --> I4{"Moderator Approved?"}
    I4 -- "Changes Requested" --> I3
    I4 -- "Approved" --> I5["4. Individual Workspace<br/>Auto-Provisioned"]
    I5 --> I6["5. Create Course &<br/>Build Curriculum"]
    I6 --> I7["6. Submit Course for<br/>Moderation & Publish"]
    I7 --> I8["7. Create Offerings<br/>(Self-Paced / Group / Cohort / 1-on-1 / Hybrid)"]
    I8 --> I9["8. Set Configurable Capacity<br/>& Pricing"]
    I9 --> I10["9. Configure Recurring Schedules<br/>or 1-on-1 Availability"]
    I10 --> I11["10. Teach, Mark Attendance,<br/>Grade & Post Announcements"]
    I11 --> I12["11. Track Revenue Ledger &<br/>Request Payout"]
```

| Stage | User Actions | System Behavior & Guardrails |
| :--- | :--- | :--- |
| **Onboarding & Workspace** | Submits instructor application (bio, expertise, credentials). Once approved, receives an isolated Individual Workspace. | Enforces moderation gate before public publishing; preserves Student capabilities on the same account. |
| **Course Authoring** | Creates Course metadata, modules, video/text lessons, downloadable resources, quizzes, and assignments. | Stores private media securely; validates syllabus completeness before allowing submission for review. |
| **Multi-Offering Launch** | Launches multiple Offerings from the same Course with custom `maxCapacity` (e.g., 8, 50, 1, or unlimited), pricing, and enrollment dates. | Enforces configurable capacity rules and global instructor conflict checks across all schedules and 1-on-1 availability blocks. |
| **Teaching & Revenue** | Runs live sessions, attaches recordings, confirms attendance, grades assignments, views pending/available balances, requests payouts. | Updates ledger automatically on sales/refunds; enforces holding period before funds move to `AVAILABLE`. |

---

### 1.3 Academy Owner Journey (Setup to Multi-Instructor Operations)

Covers: **Register academy → Set up academy profile → Invite team members → Assign permissions → Add instructors → Manage courses → Monitor enrollments → Manage academy performance.**

```mermaid
flowchart LR
    A1["1. Register Academy<br/>Application"] --> A2{"Platform Approved?"}
    A2 -- "Changes Requested" --> A1
    A2 -- "Approved" --> A3["2. Academy Workspace Created<br/>(Owner Role Assigned)"]
    A3 --> A4["3. Configure Academy Profile,<br/>Branding & Payout Details"]
    A4 --> A5["4. Invite Team<br/>(Admins, Instructors, Staff)"]
    A5 --> A6["5. Assign Scoped Roles &<br/>Staff Permission Bundles"]
    A6 --> A7["6. Create Courses & Assign<br/>Instructors to Offerings"]
    A7 --> A8["7. Monitor Batch Fill Rates,<br/>Enrollments & Attendance"]
    A8 --> A9["8. Review Academy Analytics,<br/>Revenue & Request Payouts"]
```

| Stage | User Actions | System Behavior & Guardrails |
| :--- | :--- | :--- |
| **Academy Setup** | Applies with academy details and verification docs; upon approval, configures public academy page, logo, bio, and payout account. | Provisions an isolated `Academy Workspace` owned by the applicant. |
| **Team & Permissions** | Invites Academy Administrators, Academy Instructors, and Academy Staff via email; assigns granular permission bundles to Staff. | Sends time-limited invite tokens; enforces strict tenant isolation and prevents privilege escalation. |
| **Course & Batch Operations** | Oversees shared academy catalog; assigns different instructors to parallel batches/offerings of the same course. | Tracks capacity, attendance, and instructor schedule conflicts across the entire academy. |
| **Performance & Finance** | Reviews cross-instructor enrollment metrics, completion rates, academy revenue ledger, and initiates payout requests. | Keeps financial/payout controls restricted to Owner (and read-only finance visibility for Admin). |

---

### 1.4 Platform Administrator Journey (Governance, Moderation, Support & Finance)

Covers: **Review instructors and academies → Moderate courses → Handle reported content → Manage payments and commissions → Monitor platform activity** across **Course Moderator, Support Agent, Finance Administrator, and Super Administrator**.

```mermaid
flowchart TD
    P0["Platform Admin Console<br/>(Role-Scoped Modules)"] --> P1["Course Moderator"]
    P0 --> P2["Support Agent"]
    P0 --> P3["Finance Administrator"]
    P0 --> P4["Super Administrator"]

    P1 --> M1["Review Instructor &<br/>Academy Applications"]
    P1 --> M2["Review Submitted Courses<br/>(Approve / Request Changes / Reject)"]
    P1 --> M3["Investigate Content Reports &<br/>Suspend Violating Offerings"]

    P2 --> SU1["Inspect Enrollment &<br/>Access Issues"]
    P2 --> SU2["Triage Refund Requests &<br/>Escalate to Finance"]

    P3 --> F1["Monitor GMV, Gateways &<br/>Commission Ledgers"]
    P3 --> F2["Approve/Execute Refunds &<br/>Approve Workspace Payouts"]

    P4 --> SA1["Manage Categories, Global Settings,<br/>Operator Roles & Audit Logs"]
```

---

## 2. Core Operational Flows

### 2.1 Registration & Onboarding Flow

```mermaid
sequenceDiagram
    actor User
    participant Web as Qudraty Web App
    participant Auth as Auth & Role Service
    participant Mod as Moderator Queue

    User->>Web: Register (Name, Email, Password)
    Web->>Auth: Create User + Assign Default STUDENT Role
    Auth-->>User: Account Active (Student Portal Ready)

    opt Apply as Individual Instructor or Academy Owner
        User->>Web: Submit Instructor or Academy Application
        Web->>Mod: Enqueue Application (Status: PENDING_REVIEW)
        Mod->>Mod: Moderator Reviews Credentials
        alt Approved
            Mod->>Auth: Provision Workspace + Assign Owner/Instructor Role
            Auth-->>User: Email + In-App Notification (Workspace Active)
        else Changes Requested / Rejected
            Mod-->>User: Structured Feedback Notification
        end
    end
```

---

### 2.2 Course Publishing & Moderation Flow

```mermaid
stateDiagram-v2
    [*] --> DRAFT : Instructor / Authorized Staff Creates Course
    DRAFT --> IN_REVIEW : Submit for Review (Validates Syllabus & Media)
    IN_REVIEW --> CHANGES_REQUESTED : Moderator Requests Revisions
    CHANGES_REQUESTED --> IN_REVIEW : Resubmit After Edits
    IN_REVIEW --> APPROVED : Moderator Approves
    IN_REVIEW --> REJECTED : Moderator Rejects (With Reason)
    APPROVED --> PUBLISHED : Workspace Publishes Course + Active Offering
    PUBLISHED --> SUSPENDED : Moderator / Admin Policy Action
    SUSPENDED --> PUBLISHED : Issue Resolved & Reinstated
    PUBLISHED --> ARCHIVED : Workspace Archives Course (Existing Students Keep Access)
```

---

### 2.3 Enrollment Flow (Self-Paced, Cohort, Fixed Group & Hybrid)

```mermaid
sequenceDiagram
    actor Student
    participant UI as Marketplace UI
    participant Enroll as Enrollment Service
    participant DB as PostgreSQL (ACID Tx)
    participant Pay as Payment Gateway

    Student->>UI: Select Offering + Optional Coupon
    UI->>Enroll: Initiate Enrollment
    Enroll->>DB: Begin Transaction
    Enroll->>DB: Check No Duplicate Active Enrollment
    Enroll->>DB: Lock Offering Row & Check (enrolled + activeHolds < maxCapacity)
    alt Capacity Exhausted
        DB-->>Enroll: Rollback (Sold Out)
        Enroll-->>Student: Show Offering Full
    else Seat Available
        Enroll->>DB: Create PENDING_PAYMENT Enrollment + Seat Hold (e.g., 15m TTL)
        DB-->>Enroll: Commit
        alt Free Offering
            Enroll->>DB: Promote Enrollment to ACTIVE immediately
            Enroll-->>Student: Redirect to Student Learning Dashboard
        else Paid Offering
            Enroll->>Pay: Create Checkout Session (with Idempotency Key)
            Pay-->>Student: Complete Payment
            Pay->>Enroll: Signed Webhook (payment.succeeded)
            Enroll->>DB: Tx: Mark Enrollment ACTIVE, Release Hold, Record Ledger Split
            Enroll-->>Student: Receipt Email + Instant Course Access
        end
    end
```

---

### 2.4 One-to-One Class Booking & Rescheduling Flow

```mermaid
sequenceDiagram
    actor Student
    participant UI as Booking Calendar UI
    participant Sched as Scheduling Service
    participant DB as PostgreSQL (ACID Tx)
    participant Notify as Notification Service

    Student->>UI: Select 1-on-1 Offering
    UI->>Sched: Fetch Open Slots (Converted to Student Timezone)
    Sched->>DB: Read Instructor Availability - Existing Bookings - Live Sessions
    Sched-->>UI: Available Time Slots

    Student->>UI: Pick Slot & Confirm Booking
    UI->>Sched: Lock & Book Slot
    Sched->>DB: Tx: Verify No Overlapping Session for Instructor Globally
    alt Conflict Detected
        DB-->>Sched: Rollback (Slot Taken)
        Sched-->>Student: Prompt to Pick Another Slot
    else Slot Free
        Sched->>DB: Create 1-on-1 Session + Link to Enrollment (Capacity = 1)
        DB-->>Sched: Commit
        Sched->>Notify: Send Confirmation & Calendar Details to Student + Instructor
    end

    opt Student Requests Reschedule
        Student->>Sched: Request New Slot
        Sched->>DB: Verify Within Policy Notice Window (e.g., >= 24h) + No Conflict
        Sched->>DB: Update Session Timestamp Atomically
        Sched->>Notify: Notify Instructor & Student of Updated Time
    end
```

---

### 2.5 Academy Management Flow

```mermaid
flowchart TD
    Owner["Academy Owner"] --> Setup["Configure Academy Branding &<br/>Payout Account"]
    Owner --> Invite["Send Email Invite<br/>(Admin / Instructor / Staff)"]
    Invite --> Accept{"Invitee Accepts?"}
    Accept -- "No / Expired" --> Revoke["Resend or Cancel Invite"]
    Accept -- "Yes" --> Join["Membership Active in<br/>Academy Workspace"]
    Join --> RoleBranch{"Assigned Role"}
    RoleBranch -- "Academy Admin" --> Ops["Manage Courses, Offerings,<br/>Staff & Rosters"]
    RoleBranch -- "Academy Instructor" --> Teach["Manage Assigned Courses,<br/>Availability, Live Classes & Grading"]
    RoleBranch -- "Academy Staff" --> Staff["Operate Strictly Within<br/>Assigned Permission Bundle"]
    Ops --> Monitor["Owner Monitors Enrollments,<br/>Attendance & Revenue Ledger"]
    Teach --> Monitor
    Staff --> Monitor
```

---

### 2.6 Payment, Commission, Refund & Payout Flow

```mermaid
sequenceDiagram
    actor Student
    participant Gateway as Payment Gateway
    participant Billing as Billing & Ledger Service
    participant Finance as Finance Admin
    actor Creator as Instructor / Academy Owner

    Student->>Gateway: Pay Gross Amount (List Price - Coupon)
    Gateway->>Billing: Webhook: Payment Captured (Idempotent)
    Billing->>Billing: Calculate Platform Commission + Net Workspace Earnings
    Billing->>Billing: Append Ledger Entries (Workspace Balance: PENDING / Escrow)

    alt Refund Requested Within Policy
        Student->>Billing: Submit Refund Request
        Finance->>Billing: Review & Approve Refund
        Billing->>Gateway: Execute Full/Partial Refund
        Billing->>Billing: Append Reversal Ledger Entry & Update Enrollment -> REFUNDED
    else Holding Window Expires Without Refund
        Billing->>Billing: Transition Net Earnings: PENDING -> AVAILABLE
        Creator->>Billing: Request Payout (From AVAILABLE Balance)
        Finance->>Billing: Verify & Approve Payout Batch
        Billing-->>Creator: Payout Settled + Downloadable Statement
    end
```

---

## 3. PRD Feature Coverage & Traceability Check

This matrix confirms that **every major functional requirement (`FR-01`–`FR-16`) and all 5 delivery models** from `docs/PRODUCT_REQUIREMENTS.md` are covered by at least one mapped user journey and operational flow.

| PRD Ref | Requirement / Feature Area | Covered By Journey(s) | Covered By Flow(s) |
| :--- | :--- | :--- | :--- |
| **FR-01** | Identity, Multi-Role Access & Workspace Context | Student, Individual Instructor, Academy Owner, Platform Admin | Registration & Onboarding (2.1) |
| **FR-02** | Instructor Onboarding & Approval | Individual Instructor, Platform Admin | Registration & Onboarding (2.1) |
| **FR-03** | Academy Onboarding & Staff Permissions | Academy Owner, Platform Admin | Registration & Onboarding (2.1), Academy Management (2.5) |
| **FR-04** | Course Creation, Curriculum & Publication | Individual Instructor, Academy Owner, Platform Admin | Course Publishing & Moderation (2.2) |
| **FR-05** | Multi-Format Offerings (All 5 Delivery Models) | Student (Compare Offerings), Individual Instructor, Academy Owner | Enrollment Flow (2.3), 1-on-1 Booking Flow (2.4) |
| **FR-06** | Batch, Cohort & Configurable Capacity Management | Individual Instructor, Academy Owner, Student | Enrollment Flow (2.3) |
| **FR-07** | Class Scheduling, Recurrence & 1-on-1 Availability | Individual Instructor, Academy Owner, Student | 1-on-1 Class Booking Flow (2.4) |
| **FR-08** | Public Marketplace, Categories, Search & Profiles | Student (Guest → Registered) | Student Journey (1.1) |
| **FR-09** | Student Enrollment & Seat Reservation | Student, Support Agent | Enrollment Flow (2.3), 1-on-1 Booking Flow (2.4) |
| **FR-10** | Payments, Promotional Coupons & Refunds | Student, Individual Instructor, Academy Owner, Finance Admin, Support Agent | Enrollment Flow (2.3), Payment & Payout Flow (2.6) |
| **FR-11** | Commissions, Earnings Ledger & Payouts | Individual Instructor, Academy Owner, Finance Admin | Payment & Payout Flow (2.6) |
| **FR-12** | Student Dashboard, Protected Video, Live Classes & Attendance | Student, Individual Instructor, Academy Owner/Staff | Student Journey (1.1), Instructor Journey (1.2) |
| **FR-13** | Quizzes, Assignments, Grading & Verifiable Certificates | Student, Individual Instructor, Academy Instructor | Student Journey (1.1), Instructor Journey (1.2) |
| **FR-14** | Announcements, Q&A Discussions & Notifications | Student, Individual Instructor, Academy Staff | Onboarding (2.1), Booking (2.4), Enrollment (2.3) |
| **FR-15** | Platform Moderation & Content Reports | Platform Admin (Moderator, Support Agent) | Onboarding (2.1), Publishing & Moderation (2.2) |
| **FR-16** | Platform Administration, Finance & Analytics | Platform Admin (Super Admin, Finance Admin), Academy Owner, Instructor | Platform Admin Journey (1.4), Payment & Payout Flow (2.6) |
