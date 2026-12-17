# Qudraty LMS — Architecture Decision Records (ADRs)

- **Document Version:** 1.0
- **Phase:** Phase 06 — System Architecture & Database Design
- **Product Name:** Qudraty LMS
- **Last Updated:** 2026-12-17

---

## ADR-001: Modular Monolith over Microservices
- **Status:** Accepted
- **Context:** Qudraty LMS spans 9 bounded contexts (identity, workspaces, catalog, scheduling, enrollment, billing, learning, assessment, moderation) with tight transactional invariants across seat capacity, 1-on-1 bookings, and financial ledgers.
- **Decision:** Build a **Modular Monolith** in Next.js App Router + PostgreSQL with strict module folders (`src/modules/*`) and acyclic service boundaries.
- **Consequences:** Enables single-database ACID transactions, fast local testing, and simple deployment; requires discipline (lint/review rules) to prevent cross-module repository imports.

## ADR-002: PostgreSQL + Prisma ORM with Raw SQL Migration Extensions
- **Status:** Accepted
- **Context:** Relational integrity, concurrent seat reservations, and global instructor schedule overlap prevention require database-level guarantees beyond basic ORM CRUD.
- **Decision:** Use **PostgreSQL** with **Prisma ORM** for schema management and type-safe queries, augmented by custom SQL inside Prisma migrations for `btree_gist` exclusion constraints, partial unique indexes, `CHECK` constraints, and `SELECT ... FOR UPDATE` row locks.
- **Consequences:** Prevents race-condition overbooking and double-booked instructors at the database engine level; migrations must be tested against real PostgreSQL (not SQLite).

## ADR-003: Unified `Workspace` Model for Individual Instructors & Academies
- **Status:** Accepted
- **Context:** Both Independent Instructors and multi-instructor Academies own courses, offerings, coupons, financial ledgers, and payouts.
- **Decision:** Model both under a single `workspaces` table (`type: INDIVIDUAL | ACADEMY`) with `workspace_memberships` for access control.
- **Consequences:** Eliminates duplicated polymorphic foreign keys (`instructorId` vs `academyId`) across courses, offerings, ledgers, and payouts; cleanly enforces tenant isolation via `workspace_id`.

## ADR-004: Strict `Course` → `CourseOffering` → `Session` Separation
- **Status:** Accepted
- **Context:** One course (e.g., *English Speaking Masterclass*) must launch simultaneously as an 8-seat group, 50-seat group, 1-on-1 coaching, self-paced track, and hybrid cohort without duplicating curriculum.
- **Decision:** Keep curriculum on `courses` / `course_sections` / `lessons`, commercial & capacity rules on `course_offerings` (with unified `GROUP_LIVE` + configurable `max_capacity`), batch metadata on `cohorts`, and scheduled live events on `sessions`.
- **Consequences:** Zero content duplication and arbitrary configurable capacities; requires catalog queries to join active published offerings.

## ADR-005: Database-Level Concurrency & Idempotency Controls
- **Status:** Accepted
- **Context:** Two students may click checkout for the last seat simultaneously, two students may book the same 1-on-1 slot, or a payment gateway may deliver the same webhook twice.
- **Decision:** Enforce `SELECT ... FOR UPDATE` locks on `course_offerings` and `booking_slots`, partial unique indexes on active enrollments, `EXCLUDE USING gist` on `sessions` per `instructor_id`, and a unique `(provider, external_event_id)` table (`webhook_events`).
- **Consequences:** Guarantees zero overbooking, zero double-booked instructors, and idempotent payment fulfillment even under retries or concurrent load.

## ADR-006: Append-Only Financial Ledger with Integer Minor Currency Units
- **Status:** Accepted
- **Context:** Mutable balance fields and floating-point money calculations lead to rounding errors and irreconcilable disputes during refunds and payouts.
- **Decision:** Store all monetary values as integer minor units (`amount_minor` + ISO-4217 `currency`), snapshot commission rates at capture time, and record all financial movements as append-only `ledger_entries` (`SALE_CREDIT`, `COMMISSION_DEBIT`, `REFUND_REVERSAL`, `PAYOUT_DEBIT`).
- **Consequences:** Complete financial auditability and deterministic reconciliation; balance reads aggregate or query indexed ledger views.

## ADR-007: Server Actions vs. Route Handlers Split
- **Status:** Accepted
- **Context:** Next.js App Router supports both Server Actions and Route Handlers.
- **Decision:** Use **Server Actions** for authenticated first-party UI mutations (course creation, offering updates, staff invites, moderation decisions, attendance marking) paired with Zod + `revalidatePath`. Use **Route Handlers** (`src/app/api/*`) for public cacheable catalog reads, third-party payment/video webhooks, signed media access redirects, public certificate verification, and internal cron/health endpoints.
- **Consequences:** Clean separation between first-party form mutations and external/cacheable HTTP contracts.

## ADR-008: Provider-Agnostic Integration Adapters
- **Status:** Accepted
- **Context:** Payment gateways (Stripe vs. SSLCommerz), video hosts (S3/Mux/Cloudflare), live meeting tools (Zoom/Meet/LiveKit), and email providers vary by launch region and scale.
- **Decision:** Wrap all external services behind TypeScript interfaces in `src/integrations/*` injected into domain services.
- **Consequences:** Swapping providers requires adding one adapter file without touching domain logic or database schemas.

## ADR-009: UTC Storage with IANA Timezone Rendering
- **Status:** Accepted
- **Context:** Instructors and students operate across different timezones and daylight saving transitions.
- **Decision:** Store all timestamps in PostgreSQL `TIMESTAMPTZ` (UTC) and store IANA timezone identifiers (e.g., `Asia/Dhaka`, `America/New_York`) on users, offerings, and instructor availability rules.
- **Consequences:** Eliminates DST drift and timezone ambiguity on live sessions and 1-on-1 bookings.

## ADR-010: Idempotent DB Sweeps First, Redis + BullMQ When Justified
- **Status:** Accepted
- **Context:** Adding Redis + BullMQ on day one increases local setup and operational overhead before traffic demands distributed queues.
- **Decision:** Implement background sweeps (seat-hold expiry, waitlist promotion, escrow maturity, session reminders) as idempotent service functions triggered via scheduled cron endpoints in MVP, and migrate high-volume async jobs to Redis + BullMQ when throughput justifies it.
- **Consequences:** Keeps MVP infrastructure lean (Next.js + PostgreSQL + S3) while preserving a drop-in upgrade path to BullMQ.
