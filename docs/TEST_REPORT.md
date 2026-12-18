# Qudraty LMS — Automated & Verification Test Report

- **Project Name:** Qudraty LMS
- **Last Updated:** 2026-12-17

---

## Phase 07 — Project Initialization & Foundation

| Check / Command | Status | Actual Result |
| :--- | :---: | :--- |
| `npx prisma validate` | **PASS** | `prisma/schema.prisma` valid |
| `npx prisma generate` | **PASS** | Generated Prisma Client v6.19.3 |
| `npx prisma migrate dev --name init_foundation` | **PASS** | Created & applied `20261217105851_init_foundation` on Neon PostgreSQL (`neondb`) |
| `npx prisma migrate deploy` | **PASS** | Applied `20261217105900_pg_integrity_constraints` (`btree_gist`, `no_overlapping_instructor_sessions`, partial unique active enrollment index, `CHECK` constraints) |
| `npm run typecheck` (`tsc --noEmit`) | **PASS** | 0 TypeScript errors (strict mode + `noUncheckedIndexedAccess`) |
| `npm run lint` (`next lint`) | **PASS** | `✔ No ESLint warnings or errors` |
| `npm run test` (`vitest run`) | **PASS** | 1 test file passed, 3/3 unit tests passed (`tests/unit/foundation.test.ts`) |
| `npm run build` (`next build`) | **PASS** | Compiled in 6.2s, 9/9 static & dynamic routes generated cleanly |
| Live Browser & DB Health Check (`http://localhost:3000`) | **PASS** | `/`, `/login`, `/register`, `/student`, `/workspace`, `/admin` returned HTTP 200 with 0 console errors; `/api/health` returned `{"ok":true,"data":{"status":"ok","service":"qudraty-lms","db":"connected"}}` |
| Playwright E2E Setup (`playwright.config.ts` + `tests/e2e/foundation.spec.ts`) | **CONFIGURED** | Test suite authored & TypeScript-verified; browser binaries installable via `npx playwright install chromium` when running CLI E2E |

### Issues Found & Fixed During Phase 07
- **PostgreSQL `42P17` Immutability Error on `tstzrange`:** Prisma's default `DateTime` maps to `TIMESTAMP(3)` without time zone, so `tstzrange()` failed as non-immutable in the `EXCLUDE USING gist` constraint. Resolved by switching to `tsrange("starts_at", "ends_at", '[)')` (immutable on UTC `TIMESTAMP(3)`), marking the failed migration rolled back, and re-applying cleanly via `npx prisma migrate deploy`.

---

## Phase 08 — Authentication & Multi-Workspace Management

| Check / Command | Status | Actual Result |
| :--- | :---: | :--- |
| `npx prisma migrate dev --name phase08_auth_workspaces` | **PASS** | Applied `20261217110558_phase08_auth_workspaces` (`auth_sessions`, `verification_tokens`, `workspace_invitations`, `AccountStatus`, `STUDENT` platform role) on Neon PostgreSQL |
| `npm run typecheck` (`tsc --noEmit`) | **PASS** | 0 TypeScript errors (strict mode) |
| `npm run lint` (`next lint`) | **PASS** | `✔ No ESLint warnings or errors` |
| `npm run test` (`vitest run`) | **PASS** | **3 test files passed, 14/14 tests passed** (`foundation.test.ts` 3/3, `auth-security.test.ts` 8/8, `phase08-auth-workspaces.test.ts` live Neon DB integration 3/3) |
| `npm run build` (`next build`) | **PASS** | Compiled in 4.7s, 10/10 routes built cleanly |

### Security Scenarios Verified (Unit + Live Neon PostgreSQL Integration)
- **Unauthorized Access (401):** Unauthenticated calls rejected by `requireAuth`.
- **Cross-Workspace Access (403):** Outsider attempting to view/edit another workspace rejected by `requireWorkspacePermission`.
- **Permission Escalation (403):** Inviting/promoting `ACADEMY_OWNER`, `ACADEMY_ADMIN` promoting another `ACADEMY_ADMIN` or modifying `ACADEMY_OWNER`, and `ACADEMY_INSTRUCTOR`/`ACADEMY_STAFF` inviting members all blocked.
- **Invalid & Mismatched Invitations (400/403):** Invalid tokens, reused tokens, and mismatched user email addresses rejected.
- **Session Expiry:** Expired `auth_sessions` return `null` on resolution.
- **Account Suspension (403):** `SUPER_ADMIN` suspension revokes all active sessions immediately and blocks subsequent login.
- **Password Reset Session Revocation:** Completing password reset invalidates all prior sessions and old credentials.

---

## Phase 09 — Instructor, Academy & Course Builder

| Check / Command | Status | Actual Result |
| :--- | :---: | :--- |
| `npx prisma migrate dev --name phase09_course_builder` | **PASS** | Applied `20261217112804_phase09_course_builder` on Neon PostgreSQL (`neondb`) |
| `npm run typecheck` (`tsc --noEmit`) | **PASS** | 0 TypeScript errors |
| `npm run lint` (`next lint`) | **PASS** | `✔ No ESLint warnings or errors` |
| `npm run test` (`vitest run`) | **PASS** | **4 test files passed, 16/16 tests passed** (including `tests/integration/phase09-course-builder.test.ts` live Neon DB tests) |
| `npm run build` (`next build`) | **PASS** | Compiled in 5.8s, all 14 routes built cleanly |

### Phase 09 Scenarios Verified (Live Neon PostgreSQL Integration)
- **Course Creation & Draft Persistence:** Created course with all 11 metadata fields (title, subtitle, description, category, subcategory, level, language, thumbnail, learning objectives, requirements, target audience) and verified draft updates persist.
- **Curriculum & Lesson Ordering:** Added sections, video/text lessons, free preview flags, and downloadable resources; reordered lessons atomically `[C, A, B]` and confirmed persisted ordering via `getCourseForBuilder`.
- **Ownership & Academy Permission Boundaries:** Blocked `ACADEMY_STAFF` without `MANAGE_COURSES` from creating courses; blocked `ACADEMY_INSTRUCTOR` B from editing `ACADEMY_INSTRUCTOR` A's course; confirmed `ACADEMY_OWNER` can manage academy courses.
- **Publication Workflow:** Blocked empty draft submission (`BR-08`), blocked direct `DRAFT → PUBLISHED` bypass, blocked non-moderator moderation, and verified full `DRAFT → IN_REVIEW → REJECTED → IN_REVIEW → APPROVED → PUBLISHED → ARCHIVED` lifecycle with audit logs.

---

## Phase 10 — Course Offerings, Cohorts & Scheduling

| Check / Command | Status | Actual Result |
| :--- | :---: | :--- |
| `npx prisma migrate dev --name phase10_offerings_fields` | **PASS** | Applied `20261217113355_phase10_offerings_fields` on Neon PostgreSQL (`neondb`) |
| `npm run typecheck` (`tsc --noEmit`) | **PASS** | 0 TypeScript errors |
| `npm run lint` (`next lint`) | **PASS** | `✔ No ESLint warnings or errors` |
| `npm run test` (`vitest run`) | **PASS** | **6 test files passed, 19/19 tests passed** (`scheduling-time.test.ts` 2/2 + `phase10-offerings-scheduling.test.ts` live Neon DB concurrency & scheduling suite) |
| `npm run build` (`next build`) | **PASS** | Compiled cleanly with `/courses/[courseId]/offerings`, `/instructor/scheduling`, and `/catalog/[slug]` |

### Phase 10 Scenarios Verified (Unit + Live Neon PostgreSQL Integration)
1. **8-Person Group Capacity:** Filled 7 seats cleanly; 8th seat transitions offering to `FULL`.
2. **50-Person Group Capacity:** Configured & validated alongside 8-person and 1-on-1 offerings on the same parent Course.
3. **One-to-One Booking:** Instructor availability → generated 60m slots → atomic `FOR UPDATE` 1-on-1 booking creating a `Session` + `Enrollment`.
4. **Full Group Rejection & Waitlist:** Excess learners rejected with `409 CAPACITY_EXHAUSTED` and admitted to FIFO Waitlist (`position = 1`).
5. **Concurrent Booking:** 3 students racing via `Promise.allSettled` for the 8th seat → strictly 1 winner, 2 rejected; 2 students racing for the same 1-on-1 slot → strictly 1 winner, 1 rejected.
6. **Duplicate Enrollment Protection:** Same student enrolling twice in the same offering rejected (`409 DUPLICATE_ENROLLMENT`).
7. **Timezone Conversion:** Verified `Asia/Dhaka` (UTC+6) and `America/New_York` (UTC-5) local wall-time ↔ UTC accuracy.
8. **Recurring Schedules & Break Dates:** Multi-weekday (Tue/Thu) generator skipped configured holiday break date (`2027-02-04`) accurately.
9. **Instructor Conflict Detection:** Overlapping session on a second offering rejected directly by PostgreSQL `no_overlapping_instructor_sessions` (`23P01`) and mapped to `409 SCHEDULE_CONFLICT`.
10. **Rescheduling, Cancellations & Hold Expiry:** Session rescheduling, individual session cancellation, offering cancellation (cascading to cancel all future sessions), and stale `PENDING_PAYMENT` seat hold expiration all verified.

---

## Phase 11 — Public Course Marketplace

| Check / Command | Status | Actual Result |
| :--- | :---: | :--- |
| `npx prisma migrate dev --name phase11_marketplace_reviews` | **PASS** | Applied `20261217114245_phase11_marketplace_reviews` (`course_reviews`, `avg_rating`, `review_count`) on Neon PostgreSQL |
| `npm run typecheck` (`tsc --noEmit`) | **PASS** | 0 TypeScript errors |
| `npm run lint` (`next lint`) | **PASS** | `✔ No ESLint warnings or errors` |
| `npm run test` (`vitest run`) | **PASS** | **7 test files passed, 20/20 tests passed** (including `phase11-marketplace.test.ts` live Neon DB suite) |
| `npm run build` (`next build`) | **PASS** | Compiled in 6.0s, all 23 routes built cleanly |

### Phase 11 Scenarios Verified (Live Neon PostgreSQL Integration)
- **Course Visibility & Private Content Boundary:** Draft courses return `null` on detail lookup and 0 search results; `DRAFT` offerings on published courses are hidden; non-preview lessons strip `videoAssetId` & `contentMarkdown`; public Instructor/Academy profiles omit private emails and unpublished drafts.
- **Search, Multi-Filters, Sorting & Pagination:** Verified keyword search, deliveryMode (`GROUP_LIVE`), price range, academy filter, `availableOnly`, `minRating`, `price_asc` sorting, and `page=1&pageSize=1` / `page=2` pagination metadata.
- **Verified Reviews Guard:** Unenrolled users rejected (`403 FORBIDDEN`) from posting reviews; enrolled student review recalculates `avgRating` & `reviewCount` atomically.

---

## Phase 12 — Enrollment, Checkout & Payment System

| Check / Command | Status | Actual Result |
| :--- | :---: | :--- |
| `npx prisma migrate dev --name phase12_payment_tax` | **PASS** | Applied `20261217114741_phase12_payment_tax` on Neon PostgreSQL (`neondb`) |
| `npm run typecheck` (`tsc --noEmit`) | **PASS** | 0 TypeScript errors |
| `npm run lint` (`next lint`) | **PASS** | `✔ No ESLint warnings or errors` |
| `npm run test` (`vitest run`) | **PASS** | **9 test files passed, 25/25 tests passed** (`billing-calculations.test.ts` 4/4 + `phase12-checkout-payments.test.ts` live Neon DB suite) |
| `npm run build` (`next build`) | **PASS** | Compiled in 4.0s, all 25 routes built cleanly |

### Phase 12 Scenarios Verified (Unit + Live Neon PostgreSQL Integration)
1. **Successful Checkout & Ledger:** Coupon discount + HMAC-signed webhook → `ACTIVE` enrollment + `Commission` snapshot + immutable `SALE_CREDIT` & `COMMISSION_DEBIT` ledger entries.
2. **Failed Payment & Waitlist Promotion:** `payment.failed` webhook marks `Payment: FAILED`, `Enrollment: EXPIRED`, releases seat, and promotes Waitlist #1 to `OFFERED`.
3. **Invalid Webhook Rejection:** Tampered/forged HMAC signature rejected (`400 BAD_REQUEST`); enrollment stays `PENDING_PAYMENT`.
4. **Duplicate Webhook Protection:** Replayed `externalEventId` returns `duplicate: true` with zero duplicate ledger rows.
5. **Duplicate Payment Request:** Replayed `idempotencyKey` returns existing checkout without double-charging.
6. **Expired Seat Reservation + Late Payment:** Payment arriving after hold expiry when offering is `FULL` triggers automatic late-payment full refund (`AUTO_REFUNDED_CAPACITY_FULL`) — zero overbooking.
7. **Refund & Commission Calculations:** Workspace-funded vs. platform-funded coupons, proportional partial/full refunds, and immutable `REFUND_REVERSAL` ledger entries verified.
8. **Concurrent Checkout & Paid 1-on-1 Booking:** 2-way `Promise.allSettled` race for last seat admits strictly 1 winner; paid 1-on-1 checkout + signed webhook creates confirmed `Session` & marks `BookingSlot: BOOKED`.

---

## Phase 13 — Student Learning Management Experience

| Check / Command | Status | Actual Result |
| :--- | :---: | :--- |
| `npx prisma migrate dev --name phase13_learning_release_rules` | **PASS** | Applied `20261217121211_phase13_learning_release_rules` on Neon PostgreSQL (`neondb`) |
| `npm run typecheck` (`tsc --noEmit`) | **PASS** | 0 TypeScript errors |
| `npm run lint` (`next lint`) | **PASS** | `✔ No ESLint warnings or errors` |
| `npm run test` (`vitest run`) | **PASS** | **10 test files passed, 26/26 tests passed** (including `phase13-student-learning.test.ts` live Neon DB suite) |
| `npm run build` (`next build`) | **PASS** | Compiled in 4.8s, all 28 routes built cleanly |

### Phase 13 Scenarios Verified (Live Neon PostgreSQL Integration)
- **Enrolled vs. Unenrolled Access:** Enrolled student receives valid HMAC-signed video playback URL and signed resource download URL; unenrolled stranger rejected (`403 FORBIDDEN`) on paid lessons, classroom state, and resources.
- **Free Preview Protection:** Free preview lesson accessible publicly while paid lessons require active/completed enrollment.
- **Scheduled Cohort Release Rules:** Cohort section configured with `unlockAfterDays = 30` blocked early access (`403 FORBIDDEN`) while Week 1 remained unlocked.
- **Lesson Completion, Progress Persistence & Resume Learning:** Marking lesson complete with `lastPositionSeconds = 245` recalculated `Enrollment.progressPercent` atomically (`33%`), and `getClassroomState` resumed directly on that lesson at `245s` with valid `prevLessonId` navigation.

---

## Phase 14 — Live Classroom & Attendance System

| Check / Command | Status | Actual Result |
| :--- | :---: | :--- |
| `npx prisma migrate dev --name phase14_live_classroom_attendance` | **PASS** | Applied `20261217121817_phase14_live_classroom_attendance` on Neon PostgreSQL (`neondb`) |
| `npm run typecheck` (`tsc --noEmit`) | **PASS** | 0 TypeScript errors |
| `npm run lint` (`next lint`) | **PASS** | `✔ No ESLint warnings or errors` |
| `npm run test` (`vitest run`) | **PASS** | **11 test files passed, 27/27 tests passed** (including `phase14-live-classroom.test.ts` live Neon DB suite) |
| `npm run build` (`next build`) | **PASS** | Compiled in 5.5s, all 32 routes built cleanly |

### Phase 14 Scenarios Verified (Live Neon PostgreSQL Integration)
- **Unauthorized Meeting Access:** Unenrolled visitor rejected (`403 FORBIDDEN`); enrolled student receives authorized HTTPS meeting link; cancelled session blocks join (`409`).
- **Instructor Permissions:** Outsider rejected (`403 FORBIDDEN`) from marking attendance or updating sessions.
- **Attendance, Duplicate Protection, Audit Corrections & CSV:** Initial attendance recorded (`ABSENT`); duplicate submission rejected (`409`); explicit audited correction (`LATE` + reason) updated row and created `ATTENDANCE_CORRECTED` audit log; CSV export verified.
- **Session Lifecycle, Conflicts, Rescheduling & 1-on-1:** Verified `SCHEDULED → CONFIRMED → LIVE → COMPLETED` (invalid `COMPLETED → LIVE` blocked), PostgreSQL `btree_gist` conflict on reschedule, cancellation, and 1-on-1 `BOOKED → CONFIRMED → NO_SHOW`.

---

## Phase 15 — Assessment & Certificate Management

| Check / Command | Status | Actual Result |
| :--- | :---: | :--- |
| `npx prisma migrate dev --name phase15_assessment_certificates` | **PASS** | Applied `20261217122401_phase15_assessment_certificates` on Neon PostgreSQL (`neondb`) |
| `npm run typecheck` (`tsc --noEmit`) | **PASS** | 0 TypeScript errors |
| `npm run lint` (`next lint`) | **PASS** | `✔ No ESLint warnings or errors` |
| `npm run test` (`vitest run`) | **PASS** | **13 test files passed, 31/31 tests passed** (including `assessment-grading.test.ts` + `phase15-assessments-certificates.test.ts` live Neon DB suite) |
| `npm run build` (`next build`) | **PASS** | Compiled in 4.7s, all 36 routes built cleanly |

### Phase 15 Scenarios Verified (Unit + Live Neon PostgreSQL Integration)
- **Quiz Submission & Answer Evaluation:** Auto-graded `MCQ_SINGLE`, `MCQ_MULTI`, `TRUE_FALSE`, and `SHORT_ANSWER` (exact match & manual-grading fallback); verified `stripCorrectAnswers` removes `isCorrect`/`correctAnswer` before delivering questions to students.
- **Attempt Limits & Server-Side Timer:** Enforced `maxAttempts` (`409 ATTEMPT_LIMIT_REACHED`); rejected late quiz submissions past server `expiresAt` (`409 TIME_LIMIT_EXCEEDED`).
- **Assignment Submission, Deadlines & Resubmission:** Blocked submissions past `dueAt` (`409 DEADLINE_PASSED`); supported returning work (`RETURNED_FOR_RESUBMISSION`) and student resubmission when permitted.
- **Grading Permissions (RBAC):** Outsider/unauthorized user rejected (`403 FORBIDDEN`) from grading assignments or quizzes; workspace instructor/owner allowed.
- **Certificate Eligibility & Public Verification:** Blocked certificate issuance until 100% lessons completed, all quizzes passed, and all assignments graded (`409 NOT_ELIGIBLE`); issued unique `QUD-YYYY-XXXXXXXX` certificate once all gates passed and verified public lookup via `verifyCertificateByCode` & `/verify/[code]`.

---

## Phase 16 — Communication & Notification System

| Check / Command | Status | Actual Result |
| :--- | :---: | :--- |
| `npx prisma migrate deploy` (`20261218000000_phase16_communication_notifications`) | **PASS** | Applied cleanly on Neon PostgreSQL (`neondb`) |
| `npm run typecheck` (`tsc --noEmit`) | **PASS** | 0 TypeScript errors |
| `npm run lint` (`next lint`) | **PASS** | `✔ No ESLint warnings or errors` |
| `npm run test` (`vitest run`) | **PASS** | **15 test files passed, 34/34 tests passed** (including `email-templates.test.ts` + `phase16-communication.test.ts` live Neon DB suite) |
| `npm run build` (`next build`) | **PASS** | Compiled in 6.1s, all 39 routes built cleanly |

### Phase 16 Scenarios Verified (Unit + Live Neon PostgreSQL Integration)
- **Email Templates & XSS Escaping:** Verified all 10 notification email templates render `[Qudraty LMS]` subjects/HTML and escape `<script>`/`<img>` tags.
- **Notification Creation, Read Status & Authorization:** Verified notification creation, unread counts, `markNotificationRead`, and `403 FORBIDDEN` when another user attempts to mark a notification read.
- **Duplicate Notification Prevention & Background Email Jobs:** Verified composite `(userId, eventKey)` deduplicates repeated events without creating duplicate notifications or duplicate `SEND_EMAIL` jobs; verified `processPendingJobs` dispatches rendered HTML via `EmailProvider` exactly once and transitions job to `COMPLETED`.
- **Direct Messaging Permissions & Visibility:** Verified enrolled student ↔ offering instructor messaging and Support Agent ↔ user messaging succeed; unenrolled student → instructor, non-support `SUPPORT` threads, and outsider thread viewing/replying all rejected (`403 FORBIDDEN`).
- **Course/Lesson Discussions, Announcements & Audited Moderation:** Verified student blocked from posting `ANNOUNCEMENT` (`403`); instructor announcement enqueues bulk student notification job; unenrolled users blocked from viewing/posting (`403`); student reporting increments `reportedCount`; instructor/moderator hiding sets `isHidden: true` + `AuditLog` (`DISCUSSION_MODERATED`) and hides message from students while retaining moderator visibility.

---

## Phase 17 — Platform Administration & Financial Operations

| Check / Command | Status | Actual Result |
| :--- | :---: | :--- |
| `npx prisma migrate deploy` (`20261218010000_phase17_admin_finance_support`) | **PASS** | Applied cleanly on Neon PostgreSQL (`neondb`) |
| `npm run typecheck` (`tsc --noEmit`) | **PASS** | 0 TypeScript errors |
| `npm run lint` (`next lint`) | **PASS** | `✔ No ESLint warnings or errors` |
| `npm run test` (`vitest run`) | **PASS** | **17 test files passed, 37/37 tests passed** (including `finance-calc.test.ts` + `phase17-admin-finance.test.ts` live Neon DB suite) |
| `npm run build` (`next build`) | **PASS** | Compiled in 4.8s, all 39 routes built cleanly |

### Phase 17 Scenarios Verified (Unit + Live Neon PostgreSQL Integration)
- **Platform-Level Access & Unauthorized Rejection:** Regular `STUDENT` rejected (`403 FORBIDDEN`) from platform dashboard metrics; `SUPER_ADMIN` receives all 10 live KPIs.
- **Course Moderation & Instructor Verification RBAC:** `FINANCE_ADMIN` rejected (`403`) from approving courses or verification applications; `COURSE_MODERATOR` approves submitted course (`IN_REVIEW → APPROVED`) and instructor verification application (updating `InstructorProfile.isVerified = true`).
- **Financial Calculations & Commission Management:** Verified deterministic integer minor-unit earnings, escrow holds, pending payouts, and zero-floor clamping; verified `COURSE_MODERATOR` blocked (`403`) from commission updates while `FINANCE_ADMIN` updates workspace commission bps.
- **Immutable Ledger Adjustments & Payout Authorization:** Verified `createAuditedLedgerAdjustment` appends `ADJUSTMENT` + `AuditLog` without mutating historical rows; verified over-balance payout request rejected (`409`); verified workspace owner cannot self-approve payout (`403`); verified `FINANCE_ADMIN` approves then settles payout, atomically appending negative `PAYOUT_DEBIT` and updating available balance.
- **User Suspension, Support Operations & Audit Trail:** Verified `SUPER_ADMIN` suspends account, `SUPPORT_AGENT` resolves payment dispute case, and all 6 governance/financial actions appear in `AuditLog`.

---

## Phase 18 — Analytics & Reporting

| Check / Command | Status | Actual Result |
| :--- | :---: | :--- |
| `npm run typecheck` (`tsc --noEmit`) | **PASS** | 0 TypeScript errors |
| `npm run lint` (`next lint`) | **PASS** | `✔ No ESLint warnings or errors` |
| `npm run test` (`vitest run`) | **PASS** | **19 test files passed, 41/41 tests passed** (including `analytics-metrics.test.ts` + `phase18-analytics.test.ts` live Neon DB suite) |
| `npm run build` (`next build`) | **PASS** | Compiled in 5.1s, all 41 routes built cleanly |

### Phase 18 Scenarios Verified (Unit + Live Neon PostgreSQL Integration)
- **Revenue Breakdown Accuracy:** Verified exact minor-unit separation of Gross Revenue, Refunds, Net Revenue, Recognized Platform Commission, Paid Instructor Earnings, and Pending Instructor Earnings strictly from server-side `LedgerEntry` rows.
- **Permission Boundaries:** Verified outsider blocked from Instructor analytics (`403`), regular `ACADEMY_INSTRUCTOR` blocked from Academy-level analytics (`403`), and workspace owner blocked from Platform analytics (`403`).
- **Date Filtering, Pagination & Empty Data:** Verified future date range excludes current enrollments/ledger entries; verified 3-course dataset paginates accurately (`pageSize=2`, `hasNextPage` true → false); verified 0-enrollment user returns clean zeroes without `NaN`.
- **CSV Export & Formula Neutralization:** Verified `/api/analytics/export` & `exportAnalyticsCsv` produce RFC-4180 CSV with spreadsheet formula-injection neutralization (`=CMD()` prefixed with `'`).
