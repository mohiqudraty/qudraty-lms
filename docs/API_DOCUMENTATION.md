# Qudraty LMS — API & Server Action Contract

- **Document Version:** 1.0
- **Status:** Draft — Pending Stakeholder Review
- **Phase:** Phase 06 — System Architecture & Database Design
- **Product Name:** Qudraty LMS
- **Depends On:** `docs/SYSTEM_ARCHITECTURE.md`, `docs/DATABASE_DESIGN.md`, `docs/USER_ROLES_AND_PERMISSIONS.md`
- **Last Updated:** 2026-12-17

---

## 1. Server Actions vs. Route Handlers Policy

| Transport | When to Use | Examples in Qudraty LMS |
| :--- | :--- | :--- |
| **Next.js Server Actions** (`src/modules/*/actions.ts`) | Authenticated, first-party UI form mutations benefiting from automatic CSRF protection, Zod validation, and `revalidatePath` / `revalidateTag`. | Create/edit Course & Sections, Create/publish Offering, Configure 1-on-1 Availability, Invite Academy Staff, Mark Attendance, Submit Assignment/Quiz, Moderate Course, Request/Approve Payout. |
| **Next.js Route Handlers** (`src/app/api/**`) | Public cacheable `GET` endpoints, external provider webhooks, signed media/file URL access, public certificate verification, file presigned upload URLs, and internal cron/health endpoints. | `GET /api/catalog/courses`, `POST /api/webhooks/payments/[provider]`, `GET /api/media/lessons/[lessonId]/access`, `GET /api/certificates/[code]`, `GET /api/health`, `POST /api/internal/jobs/*`. |

---

## 2. Standard Envelopes, Pagination & Error Conventions

### 2.1 Success Envelope (Route Handlers & Server Actions)
```json
{
  "ok": true,
  "data": { "...": "..." },
  "meta": {
    "page": 1,
    "pageSize": 20,
    "total": 84,
    "hasNextPage": true
  }
}
```

### 2.2 Error Envelope
```json
{
  "ok": false,
  "error": {
    "code": "CAPACITY_EXHAUSTED",
    "message": "This offering has reached its maximum learner capacity.",
    "fieldErrors": {}
  }
}
```

### 2.3 Canonical Error Codes & HTTP Status Mapping

| HTTP Status | Error Code | Trigger |
| :-: | :--- | :--- |
| `400` | `BAD_REQUEST` | Malformed JSON or missing webhook signature |
| `401` | `UNAUTHENTICATED` | Missing or expired session |
| `403` | `FORBIDDEN` | Missing role, cross-workspace access, or non-owner resource access |
| `404` | `NOT_FOUND` | Resource missing or soft-deleted |
| `409` | `CAPACITY_EXHAUSTED` / `SCHEDULE_CONFLICT` / `DUPLICATE_ENROLLMENT` / `INVALID_STATE` | Atomic seat limit hit, instructor double-booked, duplicate active enrollment, or illegal lifecycle transition |
| `422` | `VALIDATION_ERROR` | Zod schema failure (`fieldErrors` populated per field) |
| `429` | `RATE_LIMITED` | Too many auth/checkout/message requests |
| `500` | `INTERNAL_ERROR` | Unhandled server error (logged with correlation ID; no stack trace leaked) |

### 2.4 Pagination & Filtering Query Conventions
- **Catalog & Admin Lists:** `?q=english&category=language&deliveryMode=GROUP_LIVE&level=Intermediate&minPrice=0&maxPrice=20000&sort=popular|newest|price_asc&page=1&pageSize=20` (`pageSize` clamped to `1..50`).
- **Ledger, Notifications & Audit Logs:** Cursor pagination (`?cursor=<id>&limit=25`) for stable append-only feeds.

---

## 3. Route Handler Endpoints (`src/app/api/**`)

### 3.1 Public Marketplace & Verification (Auth: Public)

| Method | Endpoint | Query / Request | Response | Auth / Policy |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/catalog/courses` | `q`, `category`, `deliveryMode`, `level`, `language`, `page`, `pageSize` | Paginated `PUBLISHED` courses + active offering summary | Public (`catalog:browse`) |
| `GET` | `/api/catalog/courses/[slug]` | — | Course curriculum (free preview flags) + all `OPEN_FOR_ENROLLMENT` / `FULL` offerings with live remaining seat counts | Public (`catalog:browse`) |
| `GET` | `/api/catalog/offerings/[offeringId]/slots` | `from`, `to` (ISO UTC), `timezone` | Open `BookingSlot` list for `ONE_TO_ONE` offerings | Public (`catalog:browse`) |
| `GET` | `/api/certificates/[verificationCode]` | — | Immutable certificate snapshot (`studentName`, `courseTitle`, `issuerName`, `issuedAt`) | Public (`certificate:verify`) |
| `GET` | `/api/health` | — | `{ status: "ok", db: "connected" }` | Public |

### 3.2 Protected Media & Uploads (Auth: Required)

| Method | Endpoint | Request | Response | Authorization Policy |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/media/lessons/[lessonId]/access` | — | `{ playbackUrl, expiresAt }` (5–15m signed URL) | Free preview OR active `Enrollment` OR owning Workspace member / Moderator |
| `GET` | `/api/media/resources/[resourceId]/download` | — | `302` or `{ downloadUrl, expiresAt }` | Active `Enrollment` OR owning Workspace member |
| `POST` | `/api/uploads/presign` | `{ workspaceId, purpose, fileName, mimeType, sizeBytes }` | `{ uploadUrl, storageKey }` | Workspace member with `course:curriculum:edit` OR enrolled Student (for assignment upload) |

### 3.3 Webhooks & Internal Sweeps

| Method | Endpoint | Security | Behavior |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/webhooks/payments/[provider]` | HMAC signature verification + `webhook_events` unique idempotency | On `payment.succeeded`: activates `Enrollment`, books `BookingSlot` (if 1-on-1), creates `Commission` + append-only `LedgerEntry` rows. On `payment.failed`: expires hold. |
| `POST` | `/api/internal/jobs/sweep` | Bearer `CRON_SECRET` header | Runs idempotent sweeps: expire checkout seat holds, expire waitlist offers & promote next, mature escrow balances, dispatch session reminders. |

---

## 4. Server Actions Catalogue (`src/modules/*/actions.ts`)

Every Server Action validates input via **Zod**, resolves the authenticated `session`, runs `authorize(policy, resource)` in the Service layer, and returns `{ ok: true, data } | { ok: false, error }`.

### 4.1 Identity & Workspaces
- `submitInstructorApplicationAction(input)` — Auth: Student; enqueues verification application.
- `submitAcademyApplicationAction(input)` — Auth: User; enqueues Academy registration.
- `inviteWorkspaceMemberAction({ workspaceId, email, role, permissions })` — Policy: `ACADEMY_OWNER` or `ACADEMY_ADMIN` of `workspaceId` (cannot invite as `ACADEMY_OWNER`).
- `updateStaffPermissionsAction({ workspaceId, membershipId, permissions })` — Policy: `ACADEMY_OWNER` or `ACADEMY_ADMIN` of `workspaceId`.

### 4.2 Catalog & Curriculum
- `createCourseAction({ workspaceId, title, categoryId, level, description })` — Policy: `course:create` in `workspaceId`.
- `upsertCourseSectionAction({ workspaceId, courseId, title, position })` — Policy: `course:curriculum:edit` + assignment check.
- `upsertLessonAction({ workspaceId, sectionId, title, type, videoAssetId, isFreePreview })` — Policy: `course:curriculum:edit`.
- `submitCourseForReviewAction({ workspaceId, courseId })` — Policy: `course:submit_review`; enforces `BR-08` (≥1 section & ≥1 lesson).

### 4.3 Offerings, Capacity & Scheduling
- `createOfferingAction({ workspaceId, courseId, instructorId, label, deliveryMode, priceMinor, currency, maxCapacity, timezone, cohort?, recurrence? })` — Policy: `offering:create`; validates `maxCapacity >= 2` for `GROUP_LIVE`/`COHORT`/`HYBRID`, `1` for `ONE_TO_ONE`.
- `publishOfferingAction({ workspaceId, offeringId })` — Policy: `offering:publish_or_cancel`; enforces `BR-08` (`parentCourse.status === PUBLISHED`).
- `upsertAvailabilityAction({ dayOfWeek, startTimeLocal, endTimeLocal, timezone })` — Policy: Self (`availability:manage`); checks conflicts globally.
- `rescheduleSessionAction({ workspaceId, sessionId, startsAt, endsAt })` — Policy: Assigned instructor or `MANAGE_SCHEDULES` staff; enforces PostgreSQL `no_overlapping_instructor_sessions` constraint + notifies students.

### 4.4 Enrollment, Checkout & Waitlist
- `initiateEnrollmentCheckoutAction({ offeringId, bookingSlotId?, couponCode? })` — Auth: Student; runs atomic `FOR UPDATE` seat hold (`PENDING_PAYMENT`, 15m TTL) and returns payment checkout URL (or activates immediately if free).
- `joinWaitlistAction({ offeringId })` — Auth: Student; valid only when `offering.status === FULL && waitlistEnabled`.
- `requestRefundAction({ enrollmentId, reason })` — Policy: Owning Student; evaluates `BR-06` eligibility and creates refund ticket.

### 4.5 Learning, Attendance & Assessments
- `markLessonProgressAction({ enrollmentId, lessonId, completed })` — Policy: Owning Student (`ACTIVE` enrollment).
- `markAttendanceAction({ workspaceId, sessionId, records })` — Policy: Assigned instructor or `MANAGE_ROSTERS` staff.
- `submitAssignmentAction({ enrollmentId, assignmentId, contentText, attachmentKey })` — Policy: Owning Student.
- `gradeAssignmentAction({ workspaceId, submissionId, score, feedback })` — Policy: Assigned instructor (`assessment:grade`).
- `submitQuizAttemptAction({ enrollmentId, quizId, answers })` — Policy: Owning Student; auto-grades objective questions and triggers certificate check if completion criteria met.

### 4.6 Moderation & Finance Admin
- `reviewCourseModerationAction({ courseId, decision, feedback })` — Policy: `COURSE_MODERATOR` or `SUPER_ADMIN`; writes `audit_logs`.
- `reviewWorkspaceApplicationAction({ applicationId, decision, feedback })` — Policy: `COURSE_MODERATOR` or `SUPER_ADMIN`; provisions `Workspace` on approval + writes `audit_logs`.
- `executeRefundAction({ refundRequestId, amountMinor, reason })` — Policy: `FINANCE_ADMIN` or `SUPER_ADMIN`; calls `PaymentProvider.createRefund`, appends `REFUND_REVERSAL` ledger entry, sets `Enrollment → REFUNDED`, writes `audit_logs`.
- `requestWorkspacePayoutAction({ workspaceId, amountMinor })` — Policy: Workspace Owner; validates `amountMinor <= availableBalanceMinor`.
- `approvePayoutAction({ payoutId, decision, referenceNote })` — Policy: `FINANCE_ADMIN` or `SUPER_ADMIN`; appends `PAYOUT_DEBIT` ledger entry + writes `audit_logs`.
