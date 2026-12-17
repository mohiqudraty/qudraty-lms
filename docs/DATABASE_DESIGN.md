# Qudraty LMS — PostgreSQL Database Design & Prisma Schema Proposal

- **Document Version:** 1.0
- **Status:** Draft — Pending Stakeholder Review
- **Phase:** Phase 06 — System Architecture & Database Design
- **Product Name:** Qudraty LMS
- **Database Engine:** PostgreSQL 16+ with `btree_gist` extension
- **ORM:** Prisma ORM (PostgreSQL provider)
- **Last Updated:** 2026-12-17

---

## 1. Database Design Conventions

1. **Primary Keys:** Collision-resistant `cuid()` / `uuid()` strings (`TEXT` / `VARCHAR`) to prevent sequential ID enumeration (IDOR mitigation).
2. **Timestamps & Timezones:** Every table includes `created_at TIMESTAMPTZ NOT NULL DEFAULT now()` and `updated_at TIMESTAMPTZ NOT NULL`. All event times (`starts_at`, `ends_at`, `hold_expires_at`) are stored in **UTC** (`TIMESTAMPTZ`), paired with IANA timezone strings (`timezone TEXT`) where user-local display or recurrence rules apply.
3. **Monetary Precision:** All currency amounts are stored as **`INTEGER` minor units** (e.g., `12000` = `$120.00`) + `currency CHAR(3)` ISO-4217 code. Floating-point money columns are forbidden.
4. **Soft Deletion vs. Immutability:**
   - Soft delete (`deleted_at TIMESTAMPTZ`) is used on `workspaces`, `courses`, `course_sections`, `lessons`, and `course_resources` so historical enrollments and certificates stay intact.
   - Financial & governance tables (`payments`, `refunds`, `commissions`, `ledger_entries`, `payouts`, `certificates`, `audit_logs`) are **strictly append-only / never hard-deleted**.
5. **Tenant Ownership:** Every workspace-owned entity carries an indexed `workspace_id` foreign key to `workspaces(id)`.

---

## 2. Complete Table Inventory (31+ Domain Entities)

| # | Table | Purpose | Key Constraints / Indexes |
| :-: | :--- | :--- | :--- |
| 1 | `users` | Unified user identity & credentials | `UNIQUE(email)` |
| 2 | `user_platform_roles` | Platform-level roles (`COURSE_MODERATOR`, `SUPPORT_AGENT`, `FINANCE_ADMIN`, `SUPER_ADMIN`) | `UNIQUE(user_id, role)` |
| 3 | `student_profiles` | Student bio, learning goals, preferred timezone | `UNIQUE(user_id)` |
| 4 | `instructor_profiles` | Public instructor bio, headline, verification status, rating | `UNIQUE(user_id)`, `UNIQUE(handle)` |
| 5 | `workspaces` | Unified `INDIVIDUAL` Instructor Workspace & `ACADEMY` | `UNIQUE(slug)`, `INDEX(owner_id, type)` |
| 6 | `workspace_memberships` | Links users to workspaces (`ACADEMY_OWNER`, `ACADEMY_ADMIN`, `ACADEMY_INSTRUCTOR`, `ACADEMY_STAFF`) | `UNIQUE(workspace_id, user_id)` |
| 7 | `workspace_staff_permissions` | Granular capability flags for `ACADEMY_STAFF` | `UNIQUE(membership_id, permission)` |
| 8 | `categories` | Hierarchical marketplace categories (`parent_id` self-FK) | `UNIQUE(slug)` |
| 9 | `courses` | Reusable curriculum blueprint + moderation lifecycle | `UNIQUE(slug)`, `INDEX(workspace_id, status)` |
| 10 | `course_sections` | Ordered modules inside a course | `INDEX(course_id, position)` |
| 11 | `lessons` | Ordered lessons (`VIDEO`, `TEXT`, `RESOURCE`, `QUIZ_REF`, `ASSIGNMENT_REF`) | `INDEX(section_id, position)` |
| 12 | `course_resources` | Downloadable private S3 files attached to a course/lesson | `INDEX(course_id)`, `INDEX(lesson_id)` |
| 13 | `course_offerings` | Commercial launch of a course (delivery mode, price, configurable `max_capacity`) | `CHECK(max_capacity IS NULL OR max_capacity >= 1)`, `INDEX(course_id, status)` |
| 14 | `cohorts` | Batch metadata for time-bound `COHORT`/`GROUP_LIVE`/`HYBRID` offerings | `UNIQUE(offering_id)` |
| 15 | `sessions` | Scheduled live classes & booked 1-on-1 appointments (UTC) | `CHECK(ends_at > starts_at)`, **PostgreSQL `EXCLUDE USING gist` on `(instructor_id, tstzrange(starts_at, ends_at))`** |
| 16 | `instructor_availabilities` | Weekly recurring 1-on-1 windows & date blackouts per instructor | `INDEX(instructor_id, day_of_week)` |
| 17 | `booking_slots` | Discrete 1-on-1 slots (`OPEN`, `HELD`, `BOOKED`) | `UNIQUE(instructor_id, starts_at, ends_at)`, `CHECK(ends_at > starts_at)` |
| 18 | `enrollments` | Student contract in an offering (with `hold_expires_at` for `PENDING_PAYMENT`) | Partial unique index on active non-1-on-1 enrollments; `INDEX(offering_id, status)` |
| 19 | `waitlist_entries` | FIFO waitlist queue for `FULL` offerings | `UNIQUE(offering_id, student_id)` where active; `INDEX(offering_id, position)` |
| 20 | `coupons` | Platform-funded or workspace-funded discount codes | `UNIQUE(code)` |
| 21 | `payments` | Captured/attempted checkout transactions (minor units + idempotency) | `UNIQUE(idempotency_key)`, `INDEX(enrollment_id)` |
| 22 | `refunds` | Full/partial payment reversals linked to `payments` | `UNIQUE(idempotency_key)`, `INDEX(payment_id)` |
| 23 | `commissions` | Immutable commission rate & split snapshot per payment | `UNIQUE(payment_id)` |
| 24 | `ledger_entries` | Append-only financial ledger (`SALE_CREDIT`, `COMMISSION_DEBIT`, `REFUND_REVERSAL`, `PAYOUT_DEBIT`) | `INDEX(workspace_id, created_at)`, `INDEX(escrow_releases_at)` |
| 25 | `payouts` | Workspace payout requests & Finance Admin settlements | `INDEX(workspace_id, status)` |
| 26 | `assignments` | Coursework definitions attached to a course/offering | `INDEX(course_id)` |
| 27 | `quizzes` | Assessment definitions (passing score, attempts, time limit) | `INDEX(course_id)` |
| 28 | `questions` | Quiz questions & answer keys (`MCQ_SINGLE`, `MCQ_MULTI`, `TRUE_FALSE`, `SHORT_ANSWER`) | `INDEX(quiz_id, position)` |
| 29 | `submissions` | Unified `assignment_submissions` & `quiz_attempts` (modeled cleanly as 2 focused tables in Prisma) | `INDEX(enrollment_id)` |
| 30 | `certificates` | Immutable issued credentials with public verification code | `UNIQUE(verification_code)`, `UNIQUE(enrollment_id)` |
| 31 | `attendances` | Per-session, per-enrollment presence tracking | `UNIQUE(session_id, enrollment_id)` |
| 32 | `messages` | Offering announcements, lesson Q&A, and scoped discussions | `INDEX(offering_id, created_at)` |
| 33 | `notifications` | In-app & email dispatch log per user | `INDEX(user_id, read_at)` |
| 34 | `audit_logs` | Immutable security, moderation, and financial audit trail | `INDEX(actor_id, created_at)`, `INDEX(entity_type, entity_id)` |
| 35 | `webhook_events` | Payment/video webhook deduplication & signature verification log | `UNIQUE(provider, external_event_id)` |

---

## 3. Core Database ERD

```mermaid
erDiagram
    USERS ||--o{ USER_PLATFORM_ROLES : "holds"
    USERS ||--o| STUDENT_PROFILES : "has"
    USERS ||--o| INSTRUCTOR_PROFILES : "has"
    USERS ||--o{ WORKSPACE_MEMBERSHIPS : "joins"
    WORKSPACES ||--o{ WORKSPACE_MEMBERSHIPS : "has"
    WORKSPACE_MEMBERSHIPS ||--o{ WORKSPACE_STAFF_PERMISSIONS : "grants"

    WORKSPACES ||--o{ COURSES : "owns"
    CATEGORIES ||--o{ COURSES : "categorizes"
    COURSES ||--o{ COURSE_SECTIONS : "contains"
    COURSE_SECTIONS ||--o{ LESSONS : "contains"
    COURSES ||--o{ COURSE_RESOURCES : "attaches"
    COURSES ||--o{ COURSE_OFFERINGS : "launches"
    COURSE_OFFERINGS ||--o| COHORTS : "extends"

    COURSE_OFFERINGS ||--o{ SESSIONS : "schedules"
    USERS ||--o{ INSTRUCTOR_AVAILABILITIES : "defines"
    INSTRUCTOR_AVAILABILITIES ||--o{ BOOKING_SLOTS : "generates"
    BOOKING_SLOTS ||--o| SESSIONS : "books"

    COURSE_OFFERINGS ||--o{ ENROLLMENTS : "admits"
    COURSE_OFFERINGS ||--o{ WAITLIST_ENTRIES : "queues"
    ENROLLMENTS ||--o{ PAYMENTS : "paid_by"
    PAYMENTS ||--o{ REFUNDS : "reversed_by"
    PAYMENTS ||--|| COMMISSIONS : "splits"
    WORKSPACES ||--o{ LEDGER_ENTRIES : "records"
    WORKSPACES ||--o{ PAYOUTS : "settles"

    COURSES ||--o{ ASSIGNMENTS : "defines"
    COURSES ||--o{ QUIZZES : "defines"
    QUIZZES ||--o{ QUESTIONS : "contains"
    ENROLLMENTS ||--o{ ATTENDANCES : "logs"
    SESSIONS ||--o{ ATTENDANCES : "tracks"
    ENROLLMENTS ||--o| CERTIFICATES : "earns"
```

---

## 4. PostgreSQL Concurrency & Integrity Strategies

Application-level validation is **not sufficient** for race conditions. The following PostgreSQL-native mechanisms will be applied via Prisma raw SQL migrations in Phase 07+:

### 4.1 Concurrent Enrollment & Seat Hold Atomicity
```sql
-- Inside prisma.$transaction(async (tx) => { ... })
SELECT id, max_capacity, status
FROM course_offerings
WHERE id = $1
FOR UPDATE;

-- Count active seats + unexpired checkout holds atomically
SELECT COUNT(*)
FROM enrollments
WHERE offering_id = $1
  AND (
    status = 'ACTIVE'
    OR (status = 'PENDING_PAYMENT' AND hold_expires_at > NOW())
  );
```
If `max_capacity IS NOT NULL AND count >= max_capacity`, roll back immediately with `CAPACITY_EXHAUSTED`.

### 4.2 Partial Unique Index Preventing Duplicate Active Enrollments
```sql
CREATE UNIQUE INDEX uniq_student_active_offering_enrollment
ON enrollments (student_id, offering_id)
WHERE status IN ('PENDING_PAYMENT', 'ACTIVE') AND booking_slot_id IS NULL;
```

### 4.3 Database-Level Global Instructor Overlap Prevention (`btree_gist`)
```sql
CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE sessions
ADD CONSTRAINT no_overlapping_instructor_sessions
EXCLUDE USING gist (
  instructor_id WITH =,
  tstzrange(starts_at, ends_at, '[)') WITH &&
)
WHERE (status IN ('SCHEDULED', 'RESCHEDULED', 'LIVE'));
```
This guarantees at the PostgreSQL engine level that an instructor can **never** be double-booked across two offerings or two workspaces simultaneously.

### 4.4 Duplicate Payment Webhook Idempotency
```sql
-- Inside payment webhook transaction:
INSERT INTO webhook_events (id, provider, external_event_id, payload_hash)
VALUES ($1, $2, $3, $4)
ON CONFLICT (provider, external_event_id) DO NOTHING
RETURNING id;
-- If 0 rows returned -> duplicate delivery -> return 200 OK immediately.
```

---

## 5. Prisma Schema Proposal (Phase 07 Implementation Blueprint)

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

enum PlatformRole {
  COURSE_MODERATOR
  SUPPORT_AGENT
  FINANCE_ADMIN
  SUPER_ADMIN
}

enum WorkspaceType {
  INDIVIDUAL
  ACADEMY
}

enum WorkspaceRole {
  ACADEMY_OWNER
  ACADEMY_ADMIN
  ACADEMY_INSTRUCTOR
  ACADEMY_STAFF
}

enum StaffPermission {
  MANAGE_SCHEDULES
  MANAGE_ROSTERS
  MANAGE_COURSES
  POST_ANNOUNCEMENTS
  VIEW_ANALYTICS
}

enum CourseStatus {
  DRAFT
  IN_REVIEW
  CHANGES_REQUESTED
  APPROVED
  PUBLISHED
  SUSPENDED
  ARCHIVED
}

enum LessonType {
  VIDEO
  TEXT
  RESOURCE
  QUIZ_REF
  ASSIGNMENT_REF
}

enum DeliveryMode {
  SELF_PACED
  COHORT
  GROUP_LIVE
  ONE_TO_ONE
  HYBRID
}

enum OfferingStatus {
  DRAFT
  SCHEDULED
  OPEN_FOR_ENROLLMENT
  FULL
  IN_PROGRESS
  COMPLETED
  CANCELLED
  ARCHIVED
}

enum SessionStatus {
  SCHEDULED
  RESCHEDULED
  LIVE
  COMPLETED
  CANCELLED
}

enum BookingSlotStatus {
  OPEN
  HELD
  BOOKED
  BLOCKED
}

enum EnrollmentStatus {
  PENDING_PAYMENT
  ACTIVE
  COMPLETED
  CANCELLED
  REFUND_REQUESTED
  REFUNDED
  EXPIRED
}

enum WaitlistStatus {
  WAITING
  OFFERED
  CLAIMED
  EXPIRED
  CANCELLED
}

enum PaymentStatus {
  INITIATED
  CAPTURED
  FAILED
  REFUNDED
  PARTIALLY_REFUNDED
}

enum LedgerEntryType {
  SALE_CREDIT
  COMMISSION_DEBIT
  REFUND_REVERSAL
  PAYOUT_DEBIT
  ADJUSTMENT
}

enum PayoutStatus {
  REQUESTED
  APPROVED
  SETTLED
  REJECTED
}

enum AttendanceStatus {
  PRESENT
  LATE
  ABSENT
  EXCUSED
}

enum QuestionType {
  MCQ_SINGLE
  MCQ_MULTI
  TRUE_FALSE
  SHORT_ANSWER
}

model User {
  id            String   @id @default(cuid())
  email         String   @unique
  passwordHash  String?  @map("password_hash")
  fullName      String   @map("full_name")
  avatarUrl     String?  @map("avatar_url")
  timezone      String   @default("UTC")
  emailVerified DateTime? @map("email_verified")
  createdAt     DateTime @default(now()) @map("created_at")
  updatedAt     DateTime @updatedAt @map("updated_at")

  platformRoles     UserPlatformRole[]
  studentProfile    StudentProfile?
  instructorProfile InstructorProfile?
  ownedWorkspaces   Workspace[]              @relation("WorkspaceOwner")
  memberships       WorkspaceMembership[]
  taughtOfferings   CourseOffering[]         @relation("OfferingInstructor")
  taughtSessions    Session[]                @relation("SessionInstructor")
  availabilities    InstructorAvailability[]
  bookingSlots      BookingSlot[]
  enrollments       Enrollment[]
  waitlistEntries   WaitlistEntry[]
  notifications     Notification[]
  auditLogs         AuditLog[]               @relation("AuditActor")

  @@map("users")
}

model UserPlatformRole {
  id        String       @id @default(cuid())
  userId    String       @map("user_id")
  role      PlatformRole
  createdAt DateTime     @default(now()) @map("created_at")

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@unique([userId, role])
  @@map("user_platform_roles")
}

model StudentProfile {
  id        String   @id @default(cuid())
  userId    String   @unique @map("user_id")
  bio       String?
  goals     String?
  createdAt DateTime @default(now()) @map("created_at")
  updatedAt DateTime @updatedAt @map("updated_at")

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@map("student_profiles")
}

model InstructorProfile {
  id         String   @id @default(cuid())
  userId     String   @unique @map("user_id")
  handle     String   @unique
  headline   String
  bio        String
  isVerified Boolean  @default(false) @map("is_verified")
  createdAt  DateTime @default(now()) @map("created_at")
  updatedAt  DateTime @updatedAt @map("updated_at")

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@map("instructor_profiles")
}

model Workspace {
  id                   String        @id @default(cuid())
  type                 WorkspaceType
  name                 String
  slug                 String        @unique
  description          String?
  logoUrl              String?       @map("logo_url")
  ownerId              String        @map("owner_id")
  commissionRateBps    Int?          @map("commission_rate_bps") // optional override, e.g. 1500 = 15%
  isVerified           Boolean       @default(false) @map("is_verified")
  deletedAt            DateTime?     @map("deleted_at")
  createdAt            DateTime      @default(now()) @map("created_at")
  updatedAt            DateTime      @updatedAt @map("updated_at")

  owner         User                  @relation("WorkspaceOwner", fields: [ownerId], references: [id])
  memberships   WorkspaceMembership[]
  courses       Course[]
  offerings     CourseOffering[]
  coupons       Coupon[]
  ledgerEntries LedgerEntry[]
  payouts       Payout[]

  @@index([ownerId, type])
  @@map("workspaces")
}

model WorkspaceMembership {
  id          String        @id @default(cuid())
  workspaceId String        @map("workspace_id")
  userId      String        @map("user_id")
  role        WorkspaceRole
  status      String        @default("ACTIVE") // INVITED | ACTIVE | REVOKED
  createdAt   DateTime      @default(now()) @map("created_at")
  updatedAt   DateTime      @updatedAt @map("updated_at")

  workspace   Workspace                  @relation(fields: [workspaceId], references: [id], onDelete: Cascade)
  user        User                       @relation(fields: [userId], references: [id], onDelete: Cascade)
  permissions WorkspaceStaffPermission[]

  @@unique([workspaceId, userId])
  @@index([userId])
  @@map("workspace_memberships")
}

model WorkspaceStaffPermission {
  id           String          @id @default(cuid())
  membershipId String          @map("membership_id")
  permission   StaffPermission

  membership WorkspaceMembership @relation(fields: [membershipId], references: [id], onDelete: Cascade)

  @@unique([membershipId, permission])
  @@map("workspace_staff_permissions")
}

model Category {
  id        String     @id @default(cuid())
  name      String
  slug      String     @unique
  parentId  String?    @map("parent_id")
  createdAt DateTime   @default(now()) @map("created_at")
  updatedAt DateTime   @updatedAt @map("updated_at")

  parent   Category?  @relation("CategoryTree", fields: [parentId], references: [id])
  children Category[] @relation("CategoryTree")
  courses  Course[]

  @@map("categories")
}

model Course {
  id               String       @id @default(cuid())
  workspaceId      String       @map("workspace_id")
  categoryId       String       @map("category_id")
  title            String
  slug             String       @unique
  subtitle         String?
  description      String
  level            String
  language         String       @default("en")
  thumbnailKey     String?      @map("thumbnail_key")
  status           CourseStatus @default(DRAFT)
  reviewFeedback   String?      @map("review_feedback")
  deletedAt        DateTime?    @map("deleted_at")
  createdAt        DateTime     @default(now()) @map("created_at")
  updatedAt        DateTime     @updatedAt @map("updated_at")

  workspace   Workspace        @relation(fields: [workspaceId], references: [id])
  category    Category         @relation(fields: [categoryId], references: [id])
  sections    CourseSection[]
  resources   CourseResource[]
  offerings   CourseOffering[]
  assignments Assignment[]
  quizzes     Quiz[]

  @@index([workspaceId, status])
  @@index([categoryId, status])
  @@map("courses")
}

model CourseSection {
  id        String    @id @default(cuid())
  courseId  String    @map("course_id")
  title     String
  position  Int
  deletedAt DateTime? @map("deleted_at")
  createdAt DateTime  @default(now()) @map("created_at")
  updatedAt DateTime  @updatedAt @map("updated_at")

  course  Course   @relation(fields: [courseId], references: [id], onDelete: Cascade)
  lessons Lesson[]

  @@index([courseId, position])
  @@map("course_sections")
}

model Lesson {
  id              String     @id @default(cuid())
  sectionId       String     @map("section_id")
  title           String
  type            LessonType
  position        Int
  durationSeconds Int?       @map("duration_seconds")
  videoAssetId    String?    @map("video_asset_id")
  contentMarkdown String?    @map("content_markdown")
  isFreePreview   Boolean    @default(false) @map("is_free_preview")
  deletedAt       DateTime?  @map("deleted_at")
  createdAt       DateTime   @default(now()) @map("created_at")
  updatedAt       DateTime   @updatedAt @map("updated_at")

  section   CourseSection    @relation(fields: [sectionId], references: [id], onDelete: Cascade)
  resources CourseResource[]

  @@index([sectionId, position])
  @@map("lessons")
}

model CourseResource {
  id         String    @id @default(cuid())
  courseId   String    @map("course_id")
  lessonId   String?   @map("lesson_id")
  title      String
  storageKey String    @map("storage_key")
  mimeType   String    @map("mime_type")
  sizeBytes  Int       @map("size_bytes")
  deletedAt  DateTime? @map("deleted_at")
  createdAt  DateTime  @default(now()) @map("created_at")

  course Course  @relation(fields: [courseId], references: [id], onDelete: Cascade)
  lesson Lesson? @relation(fields: [lessonId], references: [id], onDelete: SetNull)

  @@index([courseId])
  @@index([lessonId])
  @@map("course_resources")
}

model CourseOffering {
  id                String         @id @default(cuid())
  courseId          String         @map("course_id")
  workspaceId       String         @map("workspace_id")
  instructorId      String         @map("instructor_id")
  label             String
  deliveryMode      DeliveryMode   @map("delivery_mode")
  priceMinor        Int            @map("price_minor")
  currency          String         @default("USD") @db.Char(3)
  maxCapacity       Int?           @map("max_capacity") // null = unlimited (SELF_PACED)
  waitlistEnabled   Boolean        @default(false) @map("waitlist_enabled")
  timezone          String         @default("UTC")
  enrollmentOpensAt DateTime?      @map("enrollment_opens_at")
  enrollmentClosesAt DateTime?     @map("enrollment_closes_at")
  status            OfferingStatus @default(DRAFT)
  createdAt         DateTime       @default(now()) @map("created_at")
  updatedAt         DateTime       @updatedAt @map("updated_at")

  course      Course          @relation(fields: [courseId], references: [id])
  workspace   Workspace       @relation(fields: [workspaceId], references: [id])
  instructor  User            @relation("OfferingInstructor", fields: [instructorId], references: [id])
  cohort      Cohort?
  sessions    Session[]
  enrollments Enrollment[]
  waitlists   WaitlistEntry[]
  messages    Message[]

  @@index([courseId, status])
  @@index([workspaceId, status])
  @@index([instructorId])
  @@map("course_offerings")
}

model Cohort {
  id             String    @id @default(cuid())
  offeringId     String    @unique @map("offering_id")
  batchName      String    @map("batch_name")
  startsAt       DateTime  @map("starts_at")
  endsAt         DateTime  @map("ends_at")
  minEnrollment  Int?      @map("min_enrollment")
  recurrenceRule String?   @map("recurrence_rule")
  createdAt      DateTime  @default(now()) @map("created_at")
  updatedAt      DateTime  @updatedAt @map("updated_at")

  offering CourseOffering @relation(fields: [offeringId], references: [id], onDelete: Cascade)

  @@map("cohorts")
}

model Session {
  id              String        @id @default(cuid())
  offeringId      String        @map("offering_id")
  instructorId    String        @map("instructor_id")
  bookingSlotId   String?       @unique @map("booking_slot_id")
  title           String
  startsAt        DateTime      @map("starts_at")
  endsAt          DateTime      @map("ends_at")
  meetingProvider String?       @map("meeting_provider")
  meetingJoinUrl  String?       @map("meeting_join_url")
  recordingUrl    String?       @map("recording_url")
  status          SessionStatus @default(SCHEDULED)
  createdAt       DateTime      @default(now()) @map("created_at")
  updatedAt       DateTime      @updatedAt @map("updated_at")

  offering    CourseOffering @relation(fields: [offeringId], references: [id], onDelete: Cascade)
  instructor  User           @relation("SessionInstructor", fields: [instructorId], references: [id])
  bookingSlot BookingSlot?   @relation(fields: [bookingSlotId], references: [id])
  attendances Attendance[]

  @@index([offeringId, startsAt])
  @@index([instructorId, startsAt])
  @@map("sessions")
}

model InstructorAvailability {
  id            String   @id @default(cuid())
  instructorId  String   @map("instructor_id")
  dayOfWeek     Int      @map("day_of_week") // 0 (Sun) - 6 (Sat)
  startTimeLocal String  @map("start_time_local") // HH:mm
  endTimeLocal  String   @map("end_time_local")   // HH:mm
  timezone      String
  isActive      Boolean  @default(true) @map("is_active")
  createdAt     DateTime @default(now()) @map("created_at")
  updatedAt     DateTime @updatedAt @map("updated_at")

  instructor User          @relation(fields: [instructorId], references: [id], onDelete: Cascade)
  slots      BookingSlot[]

  @@index([instructorId, dayOfWeek])
  @@map("instructor_availabilities")
}

model BookingSlot {
  id             String            @id @default(cuid())
  availabilityId String?           @map("availability_id")
  instructorId   String            @map("instructor_id")
  startsAt       DateTime          @map("starts_at")
  endsAt         DateTime          @map("ends_at")
  status         BookingSlotStatus @default(OPEN)
  holdExpiresAt  DateTime?         @map("hold_expires_at")
  createdAt      DateTime          @default(now()) @map("created_at")
  updatedAt      DateTime          @updatedAt @map("updated_at")

  availability InstructorAvailability? @relation(fields: [availabilityId], references: [id], onDelete: SetNull)
  instructor   User                    @relation(fields: [instructorId], references: [id], onDelete: Cascade)
  session      Session?

  @@unique([instructorId, startsAt, endsAt])
  @@index([instructorId, status, startsAt])
  @@map("booking_slots")
}

model Enrollment {
  id                   String           @id @default(cuid())
  studentId            String           @map("student_id")
  offeringId           String           @map("offering_id")
  bookingSlotId        String?          @map("booking_slot_id")
  status               EnrollmentStatus @default(PENDING_PAYMENT)
  holdExpiresAt        DateTime?        @map("hold_expires_at")
  progressPercent      Int              @default(0) @map("progress_percent")
  courseTitleSnapshot  String           @map("course_title_snapshot")
  offeringLabelSnapshot String          @map("offering_label_snapshot")
  enrolledAt           DateTime?        @map("enrolled_at")
  completedAt          DateTime?        @map("completed_at")
  createdAt            DateTime         @default(now()) @map("created_at")
  updatedAt            DateTime         @updatedAt @map("updated_at")

  student               User                   @relation(fields: [studentId], references: [id])
  offering              CourseOffering         @relation(fields: [offeringId], references: [id])
  payments              Payment[]
  attendances           Attendance[]
  assignmentSubmissions AssignmentSubmission[]
  quizAttempts          QuizAttempt[]
  certificate           Certificate?

  @@index([offeringId, status])
  @@index([studentId, status])
  @@index([holdExpiresAt])
  @@map("enrollments")
}

model WaitlistEntry {
  id             String         @id @default(cuid())
  offeringId     String         @map("offering_id")
  studentId      String         @map("student_id")
  position       Int
  status         WaitlistStatus @default(WAITING)
  offerExpiresAt DateTime?      @map("offer_expires_at")
  createdAt      DateTime       @default(now()) @map("created_at")
  updatedAt      DateTime       @updatedAt @map("updated_at")

  offering CourseOffering @relation(fields: [offeringId], references: [id], onDelete: Cascade)
  student  User           @relation(fields: [studentId], references: [id], onDelete: Cascade)

  @@index([offeringId, status, position])
  @@map("waitlist_entries")
}

model Coupon {
  id             String    @id @default(cuid())
  workspaceId    String?   @map("workspace_id") // null = platform-funded
  code           String    @unique
  discountType   String    @map("discount_type") // PERCENT | FIXED_MINOR
  discountValue  Int       @map("discount_value")
  maxRedemptions Int?      @map("max_redemptions")
  redeemedCount  Int       @default(0) @map("redeemed_count")
  validFrom      DateTime  @map("valid_from")
  validUntil     DateTime? @map("valid_until")
  isActive       Boolean   @default(true) @map("is_active")
  createdAt      DateTime  @default(now()) @map("created_at")

  workspace Workspace? @relation(fields: [workspaceId], references: [id])
  payments  Payment[]

  @@map("coupons")
}

model Payment {
  id                 String        @id @default(cuid())
  enrollmentId       String        @map("enrollment_id")
  couponId           String?       @map("coupon_id")
  provider           String
  providerPaymentId  String?       @map("provider_payment_id")
  idempotencyKey     String        @unique @map("idempotency_key")
  currency           String        @db.Char(3)
  listAmountMinor    Int           @map("list_amount_minor")
  discountMinor      Int           @default(0) @map("discount_minor")
  grossAmountMinor   Int           @map("gross_amount_minor")
  gatewayFeeMinor    Int           @default(0) @map("gateway_fee_minor")
  status             PaymentStatus @default(INITIATED)
  capturedAt         DateTime?     @map("captured_at")
  createdAt          DateTime      @default(now()) @map("created_at")

  enrollment Enrollment  @relation(fields: [enrollmentId], references: [id])
  coupon     Coupon?     @relation(fields: [couponId], references: [id])
  commission Commission?
  refunds    Refund[]

  @@index([enrollmentId])
  @@map("payments")
}

model Commission {
  id                 String   @id @default(cuid())
  paymentId          String   @unique @map("payment_id")
  commissionRateBps  Int      @map("commission_rate_bps")
  platformFeeMinor   Int      @map("platform_fee_minor")
  netWorkspaceMinor  Int      @map("net_workspace_minor")
  discountFundedBy   String   @default("WORKSPACE") @map("discount_funded_by") // PLATFORM | WORKSPACE
  createdAt          DateTime @default(now()) @map("created_at")

  payment Payment @relation(fields: [paymentId], references: [id])

  @@map("commissions")
}

model Refund {
  id               String   @id @default(cuid())
  paymentId        String   @map("payment_id")
  idempotencyKey   String   @unique @map("idempotency_key")
  amountMinor      Int      @map("amount_minor")
  reason           String
  approvedById     String   @map("approved_by_id")
  providerRefundId String?  @map("provider_refund_id")
  createdAt        DateTime @default(now()) @map("created_at")

  payment Payment @relation(fields: [paymentId], references: [id])

  @@index([paymentId])
  @@map("refunds")
}

model LedgerEntry {
  id               String          @id @default(cuid())
  workspaceId      String          @map("workspace_id")
  entryType        LedgerEntryType @map("entry_type")
  amountMinor      Int             @map("amount_minor") // signed: positive credit, negative debit
  currency         String          @db.Char(3)
  referenceType    String          @map("reference_type") // PAYMENT | REFUND | PAYOUT
  referenceId      String          @map("reference_id")
  escrowReleasesAt DateTime?       @map("escrow_releases_at")
  createdAt        DateTime        @default(now()) @map("created_at")

  workspace Workspace @relation(fields: [workspaceId], references: [id])

  @@index([workspaceId, createdAt])
  @@index([escrowReleasesAt])
  @@map("ledger_entries")
}

model Payout {
  id             String       @id @default(cuid())
  workspaceId    String       @map("workspace_id")
  amountMinor    Int          @map("amount_minor")
  currency       String       @db.Char(3)
  status         PayoutStatus @default(REQUESTED)
  requestedById  String       @map("requested_by_id")
  approvedById   String?      @map("approved_by_id")
  settledAt      DateTime?    @map("settled_at")
  referenceNote  String?      @map("reference_note")
  createdAt      DateTime     @default(now()) @map("created_at")
  updatedAt      DateTime     @updatedAt @map("updated_at")

  workspace Workspace @relation(fields: [workspaceId], references: [id])

  @@index([workspaceId, status])
  @@map("payouts")
}

model Assignment {
  id           String    @id @default(cuid())
  courseId     String    @map("course_id")
  title        String
  instructions String
  maxScore     Int       @default(100) @map("max_score")
  dueAt        DateTime? @map("due_at")
  createdAt    DateTime  @default(now()) @map("created_at")
  updatedAt    DateTime  @updatedAt @map("updated_at")

  course      Course                 @relation(fields: [courseId], references: [id], onDelete: Cascade)
  submissions AssignmentSubmission[]

  @@index([courseId])
  @@map("assignments")
}

model AssignmentSubmission {
  id            String    @id @default(cuid())
  assignmentId  String    @map("assignment_id")
  enrollmentId  String    @map("enrollment_id")
  contentText   String?   @map("content_text")
  attachmentKey String?   @map("attachment_key")
  score         Int?
  feedback      String?
  gradedById    String?   @map("graded_by_id")
  submittedAt   DateTime  @default(now()) @map("submitted_at")
  gradedAt      DateTime? @map("graded_at")

  assignment Assignment @relation(fields: [assignmentId], references: [id], onDelete: Cascade)
  enrollment Enrollment @relation(fields: [enrollmentId], references: [id], onDelete: Cascade)

  @@index([assignmentId, enrollmentId])
  @@map("assignment_submissions")
}

model Quiz {
  id               String   @id @default(cuid())
  courseId         String   @map("course_id")
  title            String
  passingScorePct  Int      @default(70) @map("passing_score_pct")
  maxAttempts      Int      @default(3) @map("max_attempts")
  timeLimitMinutes Int?     @map("time_limit_minutes")
  createdAt        DateTime @default(now()) @map("created_at")
  updatedAt        DateTime @updatedAt @map("updated_at")

  course    Course        @relation(fields: [courseId], references: [id], onDelete: Cascade)
  questions Question[]
  attempts  QuizAttempt[]

  @@index([courseId])
  @@map("quizzes")
}

model Question {
  id            String       @id @default(cuid())
  quizId        String       @map("quiz_id")
  type          QuestionType
  prompt        String
  optionsJson   Json?        @map("options_json")
  correctAnswer Json         @map("correct_answer")
  points        Int          @default(1)
  position      Int

  quiz Quiz @relation(fields: [quizId], references: [id], onDelete: Cascade)

  @@index([quizId, position])
  @@map("questions")
}

model QuizAttempt {
  id           String    @id @default(cuid())
  quizId       String    @map("quiz_id")
  enrollmentId String    @map("enrollment_id")
  answersJson  Json      @map("answers_json")
  scorePct     Int?      @map("score_pct")
  passed       Boolean?
  startedAt    DateTime  @default(now()) @map("started_at")
  submittedAt  DateTime? @map("submitted_at")

  quiz       Quiz       @relation(fields: [quizId], references: [id], onDelete: Cascade)
  enrollment Enrollment @relation(fields: [enrollmentId], references: [id], onDelete: Cascade)

  @@index([quizId, enrollmentId])
  @@map("quiz_attempts")
}

model Certificate {
  id                  String   @id @default(cuid())
  enrollmentId        String   @unique @map("enrollment_id")
  verificationCode    String   @unique @map("verification_code")
  studentNameSnapshot String   @map("student_name_snapshot")
  courseTitleSnapshot String   @map("course_title_snapshot")
  issuerNameSnapshot  String   @map("issuer_name_snapshot")
  issuedAt            DateTime @default(now()) @map("issued_at")

  enrollment Enrollment @relation(fields: [enrollmentId], references: [id])

  @@map("certificates")
}

model Attendance {
  id           String           @id @default(cuid())
  sessionId    String           @map("session_id")
  enrollmentId String           @map("enrollment_id")
  status       AttendanceStatus
  joinedAt     DateTime?        @map("joined_at")
  markedById   String?          @map("marked_by_id")
  updatedAt    DateTime         @updatedAt @map("updated_at")

  session    Session    @relation(fields: [sessionId], references: [id], onDelete: Cascade)
  enrollment Enrollment @relation(fields: [enrollmentId], references: [id], onDelete: Cascade)

  @@unique([sessionId, enrollmentId])
  @@map("attendances")
}

model Message {
  id          String   @id @default(cuid())
  offeringId  String   @map("offering_id")
  authorId    String   @map("author_id")
  kind        String   // ANNOUNCEMENT | DISCUSSION_POST | DISCUSSION_REPLY
  parentId    String?  @map("parent_id")
  body        String
  createdAt   DateTime @default(now()) @map("created_at")

  offering CourseOffering @relation(fields: [offeringId], references: [id], onDelete: Cascade)

  @@index([offeringId, createdAt])
  @@map("messages")
}

model Notification {
  id        String    @id @default(cuid())
  userId    String    @map("user_id")
  type      String
  title     String
  body      String
  actionUrl String?   @map("action_url")
  readAt    DateTime? @map("read_at")
  createdAt DateTime  @default(now()) @map("created_at")

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId, readAt])
  @@map("notifications")
}

model AuditLog {
  id          String   @id @default(cuid())
  actorId     String?  @map("actor_id")
  workspaceId String?  @map("workspace_id")
  action      String
  entityType  String   @map("entity_type")
  entityId    String   @map("entity_id")
  metadata    Json?
  createdAt   DateTime @default(now()) @map("created_at")

  actor User? @relation("AuditActor", fields: [actorId], references: [id], onDelete: SetNull)

  @@index([actorId, createdAt])
  @@index([entityType, entityId])
  @@map("audit_logs")
}

model WebhookEvent {
  id              String   @id @default(cuid())
  provider        String
  externalEventId String   @map("external_event_id")
  payloadHash     String   @map("payload_hash")
  processedAt     DateTime @default(now()) @map("processed_at")

  @@unique([provider, externalEventId])
  @@map("webhook_events")
}

model WorkspaceApplication {
  id           String        @id @default(cuid())
  applicantId  String        @map("applicant_id")
  type         WorkspaceType
  proposedName String        @map("proposed_name")
  credentials  Json
  status       String        @default("PENDING") // PENDING | APPROVED | CHANGES_REQUESTED | REJECTED
  reviewedById String?       @map("reviewed_by_id")
  feedback     String?
  createdAt    DateTime      @default(now()) @map("created_at")
  updatedAt    DateTime      @updatedAt @map("updated_at")

  @@index([status, createdAt])
  @@map("workspace_applications")
}

model LessonProgress {
  id                  String    @id @default(cuid())
  enrollmentId        String    @map("enrollment_id")
  lessonId            String    @map("lesson_id")
  completed           Boolean   @default(false)
  lastPositionSeconds Int       @default(0) @map("last_position_seconds")
  completedAt         DateTime? @map("completed_at")
  updatedAt           DateTime  @updatedAt @map("updated_at")

  @@unique([enrollmentId, lessonId])
  @@map("lesson_progresses")
}
```
