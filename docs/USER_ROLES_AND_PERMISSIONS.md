# Qudraty LMS — User Roles & Permissions Model

- **Document Version:** 1.0
- **Status:** Draft — Pending Stakeholder Review
- **Phase:** Phase 02 — User Roles & User Journey Mapping
- **Product Name:** Qudraty LMS
- **Depends On:** `docs/PRODUCT_REQUIREMENTS.md`
- **Last Updated:** 2026-12-17

---

## 1. Identity & Multi-Role Context Architecture

Qudraty LMS uses a **Single Identity, Multi-Context Authorization Model** combining **RBAC (Role-Based Access Control)** with **Resource Ownership & Scope Checks (ABAC / Policy Guards)**.

- **One Account, Multiple Roles:** Every person registers once (`User`). That same account can simultaneously act as:
  - A **Student** enrolled in offerings across any workspace,
  - An **Individual Instructor** owning their own Individual Workspace,
  - An **Academy Owner** of Academy A,
  - An **Academy Instructor** or **Academy Staff** member inside Academy B, and/or
  - A **Platform Operator** (e.g., Course Moderator, Support Agent, Finance Administrator, Super Administrator).
- **Explicit Scope Resolution:** Every protected action is evaluated against four dimensions:
  1. **Actor Identity** (`userId` or unauthenticated `Guest`)
  2. **Context Scope** (`PLATFORM`, `WORKSPACE`, `COURSE / OFFERING`, or `PERSONAL / STUDENT`)
  3. **Permission Key** (e.g., `offering:publish`, `payout:approve`)
  4. **Resource Ownership / Relationship Guard** (e.g., active membership in `workspaceId`, assigned instructor on `offeringId`, or active enrollment for `studentId`).

```mermaid
flowchart TD
    Req["Incoming Request / Server Action"] --> Auth{"Authenticated?"}
    Auth -- "No" --> GuestCheck{"Public Read Permission?"}
    GuestCheck -- "Yes" --> AllowPublic["Allow Public Access"]
    GuestCheck -- "No" --> Deny401["Deny: 401 Unauthorized"]

    Auth -- "Yes" --> Scope["Resolve Scope: Platform / Workspace / Course / Personal"]
    Scope --> RolePerm{"User Role Grants Permission Key?"}
    RolePerm -- "No" --> Deny403A["Deny: 403 Forbidden"]

    RolePerm -- "Yes" --> OwnerCheck{"Passes Ownership & Tenant Isolation Policy?"}
    OwnerCheck -- "No" --> Deny403B["Deny: 403 Forbidden (Cross-Tenant / Non-Owner)"]
    OwnerCheck -- "Yes" --> StateCheck{"Resource Lifecycle State Allows Action?"}
    StateCheck -- "No" --> Deny409["Deny: 409 Invalid State"]
    StateCheck -- "Yes" --> Allow["Allow + Audit Log if Sensitive"]
```

---

## 2. Complete Role Matrix (11 User Types)

| # | Role | Scope Layer | Multi-Workspace Allowed? | How Acquired | Primary Responsibility |
| :-: | :--- | :--- | :---: | :--- | :--- |
| 1 | **Guest** | Public | N/A | Unauthenticated visitor | Discover public catalog, syllabi, offerings, schedules, instructor & academy profiles. |
| 2 | **Student** | Personal / Enrollment | Enrolls across any workspace | Default on registration | Enroll/book offerings, pay, attend live classes, watch videos, submit assessments, earn certificates. |
| 3 | **Individual Instructor** | Individual Workspace | 1 Individual Workspace per user | Instructor onboarding application + Moderator approval | Author courses, launch multi-format offerings, manage availability & live sessions, teach, track earnings/payouts. |
| 4 | **Academy Owner** | Academy Workspace | Can own 1+ Academies | Academy registration + Moderator/Admin approval | Own academy brand & legal/payout profile, invite & manage team/instructors, full control over academy workspace. |
| 5 | **Academy Administrator** | Academy Workspace | Can serve in 1+ Academies | Invited/assigned by Academy Owner | Manage academy operations, staff, instructors, courses, offerings, schedules, and analytics (cannot delete academy or change legal owner). |
| 6 | **Academy Instructor** | Academy Workspace + Assigned Courses/Offerings | Can teach in 1+ Academies | Invited/assigned by Academy Owner or Academy Admin | Build assigned courses, manage assigned offerings/availability, conduct live classes, mark attendance, grade students. |
| 7 | **Academy Staff** | Academy Workspace (Granular Scoped Grants) | Can serve in 1+ Academies | Invited by Academy Owner or Academy Admin with explicit permission bundle | Support operations (batch scheduling, enrollment support, announcements, attendance follow-up) strictly within granted permissions. |
| 8 | **Course Moderator** | Platform | Platform-wide | Assigned by Super Administrator | Review instructor/academy applications, approve/request changes/reject courses, handle content/conduct reports. |
| 9 | **Support Agent** | Platform | Platform-wide | Assigned by Super Administrator | Assist students/instructors with enrollment issues, access troubleshooting, reschedule/refund intake (cannot approve payouts or alter platform config). |
| 10 | **Finance Administrator** | Platform | Platform-wide | Assigned by Super Administrator | Inspect financial ledgers, process/approve refunds, verify commissions, approve and reconcile instructor/academy payouts. |
| 11 | **Super Administrator** | Platform | Platform-wide | Provisioned by system owner / Super Admin | Full governance: platform settings, categories, default commission policies, role assignments, emergency overrides, audit logs. |

---

## 3. Detailed Permission Matrices

**Legend:** `✓` = Allowed | `O` = Allowed **only with Resource Ownership / Assignment Guard** | `C` = Configurable per staff member by Academy Owner/Admin | `—` = Denied (default).

### 3.1 Platform-Level Permissions

| Permission Key | Description | Guest | Student | Ind. Inst. | Acad. Owner | Acad. Admin | Acad. Inst. | Acad. Staff | Moderator | Support | Finance | Super Admin |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `catalog:browse` | Browse/search published courses, offerings, public profiles | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `certificate:verify` | Verify a certificate via public verification code | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `application:instructor:submit` | Apply to become an Individual Instructor | — | ✓ | — | ✓ | ✓ | ✓ | ✓ | — | — | — | — |
| `application:academy:submit` | Apply to register a new Academy Workspace | — | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | — | — | — | — |
| `application:review` | Approve, request changes, or reject Instructor/Academy applications | — | — | — | — | — | — | — | ✓ | — | — | ✓ |
| `moderation:course:review` | Review submitted courses (`APPROVE` / `CHANGES_REQUESTED` / `REJECT`) | — | — | — | — | — | — | — | ✓ | — | — | ✓ |
| `moderation:course:suspend` | Suspend a live course/offering for policy violation | — | — | — | — | — | — | — | ✓ | — | — | ✓ |
| `moderation:report:handle` | Triage and resolve reported content/user abuse tickets | — | — | — | — | — | — | — | ✓ | ✓ | — | ✓ |
| `support:enrollment:inspect` | View student enrollment/access diagnostics across platform | — | — | — | — | — | — | — | — | ✓ | ✓ | ✓ |
| `support:refund:escalate` | Review refund eligibility & escalate refund request to Finance | — | — | — | — | — | — | — | — | ✓ | ✓ | ✓ |
| `finance:ledger:view` | View platform-wide GMV, commissions, and transaction ledgers | — | — | — | — | — | — | — | — | — | ✓ | ✓ |
| `finance:refund:execute` | Approve and execute payment gateway refunds | — | — | — | — | — | — | — | — | — | ✓ | ✓ |
| `finance:payout:approve` | Approve, mark settled, or reject instructor/academy payouts | — | — | — | — | — | — | — | — | — | ✓ | ✓ |
| `finance:commission:configure` | Configure platform commission defaults & workspace overrides | — | — | — | — | — | — | — | — | — | ✓ | ✓ |
| `platform:category:manage` | Create, edit, and archive marketplace categories/subcategories | — | — | — | — | — | — | — | — | — | — | ✓ |
| `platform:coupon:global:manage` | Create/manage platform-funded global promotional coupons | — | — | — | — | — | — | — | — | — | ✓ | ✓ |
| `platform:roles:assign` | Assign or revoke platform operator roles (Moderator/Support/Finance/Admin) | — | — | — | — | — | — | — | — | — | — | ✓ |
| `platform:settings:manage` | Manage global platform configuration & feature policies | — | — | — | — | — | — | — | — | — | — | ✓ |
| `platform:audit:view` | Read immutable platform-wide security & financial audit logs | — | — | — | — | — | — | — | — | — | ✓ | ✓ |

### 3.2 Academy & Workspace-Level Permissions

> Every permission in this table is **strictly scoped to a single `workspaceId`**. Holding a role in Academy A grants zero permissions in Academy B.

| Permission Key | Description | Ind. Inst. (Own WS) | Acad. Owner | Acad. Admin | Acad. Inst. | Acad. Staff | Moderator | Finance | Super Admin |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `workspace:profile:edit` | Edit workspace name, logo, bio, public branding | O | O | O | — | C | — | — | ✓ |
| `workspace:delete_or_transfer` | Transfer ownership or archive/close workspace | O | O | — | — | — | — | — | ✓ |
| `workspace:member:invite` | Invite Academy Admin, Instructors, or Staff | — | O | O | — | — | — | — | ✓ |
| `workspace:member:role:manage` | Assign/revoke roles & staff permission bundles | — | O | O* | — | — | — | — | ✓ |
| `workspace:instructor:assign` | Assign an Academy Instructor to a Course or Offering | — | O | O | — | C | — | — | ✓ |
| `workspace:coupon:manage` | Create/manage workspace-funded promotional coupons | O | O | O | — | C | — | — | ✓ |
| `workspace:analytics:view` | View workspace enrollments, fill rates, and performance | O | O | O | — | C | — | ✓ | ✓ |
| `workspace:finance:view` | View workspace revenue ledger, commissions, and balances | O | O | O | — | — | — | ✓ | ✓ |
| `workspace:payout:configure` | Set/update workspace payout bank/account details | O | O | — | — | — | — | — | ✓ |
| `workspace:payout:request` | Request payout from available workspace balance | O | O | — | — | — | — | — | — |

*\*Guard: Academy Administrator cannot modify or remove the Academy Owner or elevate anyone to Academy Owner.*

### 3.3 Course, Offering & Session-Level Permissions

> All `O` entries require **active membership in the owning `workspaceId`** plus the ownership/assignment rules in Section 4.

| Permission Key | Description | Ind. Inst. | Acad. Owner | Acad. Admin | Acad. Inst. | Acad. Staff | Moderator | Support | Super Admin |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `course:create` | Create new course draft inside workspace | O | O | O | O* | C | — | — | — |
| `course:curriculum:edit` | Edit modules, lessons, videos, resources, quizzes | O | O | O | O | C | — | — | — |
| `course:submit_review` | Submit course draft to platform moderation queue | O | O | O | O* | C | — | — | — |
| `course:archive` | Archive course (preserving historical enrollments) | O | O | O | — | — | ✓ | — | ✓ |
| `offering:create` | Create offering (Self-Paced, Cohort, Group, 1-on-1, Hybrid) | O | O | O | O* | C | — | — | — |
| `offering:capacity_price:edit` | Configure `maxCapacity`, price, enrollment window | O | O | O | — | C | — | — | — |
| `offering:publish_or_cancel` | Open offering for enrollment or cancel offering | O | O | O | — | C | ✓ | — | ✓ |
| `session:schedule:manage` | Create/edit recurring or ad-hoc live sessions & meeting links | O | O | O | O | C | — | — | — |
| `availability:manage` | Manage own 1-on-1 weekly availability & date blackouts | O | — | — | O | — | — | — | — |
| `roster:view` | View enrolled student roster for an offering | O | O | O | O | C | — | ✓ | ✓ |
| `attendance:mark` | Record/confirm student attendance for a live session | O | O | O | O | C | — | — | — |
| `assessment:grade` | Grade assignments/subjective quiz answers & give feedback | O | O | O | O | — | — | — | — |
| `announcement:post` | Post offering-wide announcements to enrolled students | O | O | O | O | C | — | — | — |
| `discussion:moderate` | Reply to, pin, or remove lesson Q&A posts | O | O | O | O | C | ✓ | — | ✓ |

*\*Guard: For Academy Instructors, course creation/submission and offering creation depend on workspace policy (default: can edit assigned courses/sessions; creation/publishing requires Academy Owner/Admin approval unless explicitly enabled).*

### 3.4 Student-Specific Permissions

> All Student permissions are strictly bound to the authenticated user's own `userId` and verified **active enrollment** (`enrollment.status IN ('ACTIVE', 'COMPLETED')`) in the target offering.

| Permission Key | Description | Guest | Student (Not Enrolled) | Student (Active Enrolled) | Student (Completed) |
| :--- | :--- | :---: | :---: | :---: | :---: |
| `offering:enroll_or_book` | Reserve seat / book 1-on-1 slot & initiate checkout | — | ✓ (if seats/slots open) | — (duplicate blocked) | ✓ (if new offering/pack) |
| `enrollment:own:view` | View own enrollment status, payment receipt & schedule | — | — | O | O |
| `lesson:media:stream` | Request signed URL to watch protected recorded videos/resources | — | — (except free preview) | O | O |
| `lesson:progress:update` | Mark lessons complete and save playback position | — | — | O | O |
| `session:live:join` | Access live session lobby & meeting join link | — | — | O | — |
| `booking:one_to_one:reschedule` | Reschedule/cancel own 1-on-1 booking within policy window | — | — | O | — |
| `assessment:submit` | Attempt quizzes and upload assignment submissions | — | — | O | — |
| `discussion:participate` | Ask questions and reply in enrolled offering's Q&A | — | — | O | O |
| `refund:request` | Submit refund request for own eligible enrollment | — | — | O (within policy) | — |
| `certificate:download` | Download earned completion certificate & share verification link | — | — | — | O (criteria met) |
| `content:report` | Report abusive or policy-violating course/content | — | ✓ | ✓ | ✓ |

---

## 4. Resource Ownership & Policy Rules (Beyond Role Checks)

Simple `if (user.role === 'INSTRUCTOR')` checks are **forbidden** in Qudraty LMS. Every domain service must enforce explicit ownership and relationship policies:

1. **Tenant Isolation Rule:** Every workspace resource (`Course`, `Offering`, `Session`, `Coupon`, `LedgerEntry`, `Payout`) belongs to exactly one `workspaceId`. Queries and mutations must verify `workspaceId` membership before loading or modifying data.
2. **Instructor Assignment Rule:** An `Academy Instructor` can only edit curriculum, manage live sessions, mark attendance, or grade submissions for `Course` / `Offering` records where they are explicitly assigned (unless they also hold `Academy Owner` or `Academy Administrator` in that workspace).
3. **Self-Availability Rule:** Only the instructor themselves (or an Academy Owner/Admin acting on a workspace-assigned schedule conflict) may configure their personal `InstructorAvailability` blocks; conflict detection runs **globally across all workspaces** for that `userId` so an instructor cannot be double-booked across two academies or their individual workspace.
4. **Student Enrollment & Media Guard:** Signed video URLs, downloadable paid resources, live meeting links, and assessment submissions must verify an active `Enrollment` row matching `(userId, offeringId)` at request time—never relying on client-side route hiding.
5. **Financial Separation of Duties:**
   - Workspace owners/instructors can **view** their own ledger and **request** payouts, but can never mutate ledger amounts, commissions, or payout approval states.
   - `Support Agents` can inspect enrollments and escalate refunds, but only `Finance Administrators` (or `Super Administrators`) can execute refunds and approve payouts.
6. **Privilege Escalation Prevention:**
   - No workspace role can grant platform-level roles.
   - `Academy Administrators` cannot demote/remove the `Academy Owner` or modify legal payout accounts.
   - `Super Administrator` role changes require explicit audit logging.
7. **Granular Staff Permission Bundles:** `Academy Staff` permissions are stored as explicit capability flags per membership (e.g., `MANAGE_SCHEDULES`, `MANAGE_ROSTERS`, `POST_ANNOUNCEMENTS`, `MANAGE_COURSES`, `VIEW_ANALYTICS`) rather than a single coarse boolean.

---

## 5. Security & Audit Requirements for Authorization

- **Deny by Default:** Unmapped routes or missing policy checks must fail closed (`403 Forbidden`).
- **Context Switching Safety:** Active workspace context is passed explicitly (via route parameter `/workspace/[workspaceId]/...` or validated session context) and re-verified on the server on every request—never trusted from client-only state.
- **Immutable Audit Trail:** Log `actorId`, `roleContext`, `workspaceId`, `action`, `targetEntityId`, `reason`, and `timestamp` for all role assignments, staff permission changes, moderation decisions, course suspensions, refund executions, and payout approvals.
