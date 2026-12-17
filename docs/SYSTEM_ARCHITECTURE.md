# Qudraty LMS — System Architecture

- **Document Version:** 1.0
- **Status:** Draft — Pending Stakeholder Review
- **Phase:** Phase 06 — System Architecture & Database Design
- **Product Name:** Qudraty LMS
- **Depends On:** `docs/PRODUCT_REQUIREMENTS.md`, `docs/USER_ROLES_AND_PERMISSIONS.md`, `docs/DOMAIN_MODEL.md`, `docs/DESIGN_SYSTEM.md`
- **Last Updated:** 2026-12-17

---

## 1. Architectural Style: Modular Monolith

**Qudraty LMS** is architected as a **Modular Monolith** built on **Next.js App Router (TypeScript strict mode)** and **PostgreSQL (Prisma ORM)**.

### Why Modular Monolith?
- **Transactional Integrity:** Core workflows—seat reservation, 1-on-1 slot booking, enrollment activation, and append-only financial ledger postings—require atomic ACID PostgreSQL transactions across domain tables.
- **Zero Distributed Overhead:** Avoids premature microservices complexity, network serialization bugs, and distributed sagas while keeping strict module boundaries so high-load subsystems (media transcoding, notifications, realtime) can extract cleanly later.

---

## 2. Layered Architecture Separation

Every request flows strictly downward through 8 separated layers. Lower layers never import upper layers:

```mermaid
flowchart TD
    UI["1. Presentation Layer<br/>(RSC Pages, Client Components, shadcn/ui)"] --> Entry["2. Transport Layer<br/>(Next.js Route Handlers & Server Actions)"]
    Entry --> Auth["3. Authentication Layer<br/>(Auth.js Session Resolution)"]
    Auth --> Valid["4. Validation Layer<br/>(Zod Input Schemas)"]
    Valid --> Authz["5. Authorization Layer<br/>(RBAC + Workspace & Ownership Policy Engine)"]
    Authz --> Service["6. Business Services Layer<br/>(Domain Use Cases, State Machines, Tx Orchestration)"]
    Service --> Repo["7. Data Access Layer<br/>(Prisma Repositories & Raw SQL Locks)"]
    Service --> Ext["8. External Integration Adapters<br/>(Payment, Video, Live Meeting, Email, S3 Storage)"]
    Repo --> DB[("PostgreSQL Database")]
```

### Target Project Structure (Phase 07+)
```text
src/
├── app/                         # 1. Presentation & 2. Route Handlers
│   ├── (public)/                # Marketplace, Course Details, Profiles, Verify Cert
│   ├── (auth)/                  # Login, Register, Verify Email
│   ├── student/                 # Student Portal & Learning Classroom
│   ├── workspace/[workspaceId]/ # Instructor & Academy Portals (tenant-scoped)
│   ├── admin/                   # Moderator, Support, Finance, Super Admin Console
│   └── api/                     # Route Handlers (public reads, webhooks, media, cron)
├── components/                  # Shared shadcn/ui & domain UI components
├── modules/                     # 9 Bounded Context Modules (strict boundaries)
│   ├── identity/                # schemas.ts, policy.ts, service.ts, repository.ts, actions.ts
│   ├── workspace/
│   ├── catalog/
│   ├── scheduling/
│   ├── enrollment/
│   ├── billing/
│   ├── learning/
│   ├── assessment/
│   └── moderation/
├── integrations/                # 8. Provider-Agnostic Adapters
│   ├── payment/                 # PaymentProvider interface + Stripe / Sandbox adapters
│   ├── video/                   # VideoProvider interface + Mux / S3 HLS adapters
│   ├── meeting/                 # LiveMeetingProvider interface + Zoom / External Link adapters
│   ├── email/                   # EmailProvider interface + Resend / Console adapters
│   └── storage/                 # StorageProvider interface + S3 / R2 adapters
├── jobs/                        # Idempotent background sweeps (BullMQ / Cron)
└── lib/                         # Shared kernel: db.ts, auth.ts, authz.ts, errors.ts, logger.ts, time.ts
```

---

## 3. Module Dependency Diagram

Dependencies between domain modules are **strictly acyclic**. Cross-module writes go through the owning module's exported Service interface (never reaching directly into another module's Prisma repository for mutations).

```mermaid
flowchart LR
    MOD["moderation"] --> CAT["catalog"]
    MOD --> WS["workspace"]

    ASSESS["assessment"] --> LEARN["learning"]
    ASSESS --> CAT

    LEARN --> ENR["enrollment"]
    LEARN --> SCHED["scheduling"]
    LEARN --> CAT

    BILL["billing"] --> ENR
    BILL --> WS

    ENR --> SCHED
    ENR --> CAT
    ENR --> WS

    SCHED --> CAT
    SCHED --> WS

    CAT --> WS
    WS --> ID["identity"]
```

### Boundary Enforcement Rules
1. `identity` has zero dependencies on other domain modules.
2. `billing` is the **sole writer** to `payments`, `refunds`, `commissions`, `ledger_entries`, and `payouts`.
3. `enrollment` is the **sole writer** to `enrollments` and `waitlist_entries`, calling `scheduling` to lock/release 1-on-1 `booking_slots` inside a shared Prisma interactive transaction (`tx`).
4. `scheduling` is the **sole writer** to `sessions`, `instructor_availabilities`, and `booking_slots`, enforcing global cross-workspace instructor overlap checks.

---

## 4. Security Architecture

### 4.1 Authentication
- **Auth.js (v5)** with database-backed or hardened signed HTTP-only, `Secure`, `SameSite=Lax` session cookies.
- Passwords hashed with **Argon2id** (or scrypt/bcrypt with cost `>= 12`), never logged or returned in DTOs.
- Account lockout / rate limiting on login, password reset, and registration endpoints.

### 4.2 Authorization (RBAC + Workspace Isolation + Resource Ownership)
Centralized policy engine (`src/lib/authz.ts`) invoked at the start of every Service method (defense-in-depth—not only in middleware):
1. **Deny by Default:** Unmapped actions throw `ForbiddenError (403)`.
2. **Tenant Isolation:** Every workspace query scopes `WHERE workspace_id = :workspaceId` after verifying an active `WorkspaceMembership` row for `(session.userId, workspaceId)`.
3. **Resource Ownership:** Verifies instructor assignment (`offering.instructorId === userId`), student ownership (`enrollment.studentId === userId`), or granular `WorkspaceStaffPermission` flags.
4. **Lifecycle State Guard:** Verifies entity state transitions (e.g., cannot open offering if parent course is not `PUBLISHED`).

### 4.3 Protected File & Video Access
- Private course videos, downloadable resources, and assignment uploads are stored in **private S3-compatible buckets / private video streams** (never public bucket ACLs).
- Playback/download requests hit `GET /api/media/lessons/[lessonId]/access` or `GET /api/media/resources/[resourceId]/download`, which:
  1. Verifies authentication (unless `lesson.isFreePreview === true`).
  2. Verifies active `Enrollment` (`ACTIVE` or `COMPLETED`) or authorized workspace membership/moderator role.
  3. Mints a **short-lived signed URL / signed playback token** (TTL: `5–15 minutes`) bound to the asset.

### 4.4 Payment Webhook Verification & Idempotency
- Webhook endpoints (`POST /api/webhooks/payments/[provider]`) read the raw request body and verify the provider's cryptographic HMAC signature before parsing JSON.
- Every webhook event is inserted into `webhook_events (provider, external_event_id)` with a `UNIQUE` constraint inside the processing transaction—duplicate deliveries return `200 OK` immediately without re-running fulfillment or ledger writes.

### 4.5 Immutable Audit Logs
- Sensitive actions (role changes, staff permission updates, moderation decisions, course suspensions, refund executions, payout approvals) write synchronously to `audit_logs` within the same database transaction as the state change.

---

## 5. External Integration Architecture (Adapter Pattern)

No domain service imports a vendor SDK directly. Every external capability sits behind a TypeScript interface in `src/integrations/`:

| Capability | Interface | MVP Default Adapter | Production Swappable Adapters |
| :--- | :--- | :--- | :--- |
| **Payments** | `PaymentProvider` (`createCheckout`, `verifyWebhook`, `createRefund`) | `StripePaymentAdapter` (sandbox/live) + `DevSandboxPaymentAdapter` (explicitly marked non-prod for local tests) | SSLCommerz, Paddle, bKash |
| **Video Delivery** | `VideoProvider` (`createUploadUrl`, `getSignedPlaybackToken`, `deleteAsset`) | `S3SignedVideoAdapter` / `MuxVideoAdapter` | Cloudflare Stream, Bunny Stream |
| **Live Meetings** | `LiveMeetingProvider` (`createMeeting`, `updateMeeting`, `cancelMeeting`) | `ExternalLinkMeetingAdapter` (Zoom/Meet URL validation) | Zoom API, LiveKit, Google Meet API |
| **Email** | `EmailProvider` (`sendTransactional`) | `ResendEmailAdapter` / `ConsoleEmailAdapter` (dev) | Postmark, AWS SES |
| **Object Storage** | `StorageProvider` (`getPresignedUploadUrl`, `getSignedDownloadUrl`, `deleteObject`) | `S3StorageAdapter` (AWS S3 / Cloudflare R2 / MinIO) | GCS, Azure Blob |

---

## 6. Background Jobs & Concurrency Strategy

- **MVP Approach (Keep Simple & Reliable):** Design every periodic task as an **idempotent service sweep** callable via authenticated internal cron route (`/api/internal/jobs/*`) or worker:
  1. **Seat Hold Expiry Sweep** (every 1–5 min): expires `PENDING_PAYMENT` enrollments where `hold_expires_at < now()`, releases seats, and triggers FIFO waitlist promotion.
  2. **Waitlist Offer Expiry Sweep** (every 5 min): expires unclaimed `WAITLIST_OFFERED` entries and promotes next in queue.
  3. **Escrow Maturity Sweep** (hourly): transitions `ESCROW_PENDING` net workspace earnings to `AVAILABLE` once `escrow_releases_at <= now()`.
  4. **Session Reminder Sweep** (every 15 min): queues 24h and 15m reminder notifications/emails for upcoming `SCHEDULED` sessions.
- **Scale-Up Path:** Introduce **Redis + BullMQ** when background throughput (video webhooks, bulk academy emails, certificate PDF generation) justifies dedicated worker queues—zero domain rewrite required because job handlers already call the same idempotent service methods.
