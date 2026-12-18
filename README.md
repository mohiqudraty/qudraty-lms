# Qudraty LMS

A production-grade, multi-instructor **Learning Management System (LMS) & Course Marketplace** built as a Modular Monolith with **Next.js 15 App Router**, **React 19**, **strict TypeScript**, **PostgreSQL**, **Prisma ORM**, and **Tailwind CSS**.

Qudraty LMS decouples **Course Curriculum** from **Course Offerings** and **Live Sessions**, enabling independent instructors and multi-instructor academies to launch the same course simultaneously as **Self-Paced**, **Instructor-Led Cohort**, **Configurable Group Live** (e.g., 8-seat or 50-seat cohorts), **Private One-to-One** (bookable availability slots), or **Hybrid** programs.

---

## Core Capabilities

- **Multi-Role & Multi-Workspace Governance:** Separate Platform Roles (`STUDENT`, `COURSE_MODERATOR`, `SUPPORT_AGENT`, `FINANCE_ADMIN`, `SUPER_ADMIN`) and Workspace Membership Roles (`ACADEMY_OWNER`, `ACADEMY_ADMIN`, `ACADEMY_INSTRUCTOR`, `ACADEMY_STAFF`) with email-bound invitations and strict server-side RBAC/ABAC.
- **Instructor & Academy Course Builder:** Tabbed course & curriculum builder with sections, video/text lessons, downloadable resources, transactional lesson reordering, and moderated publication lifecycle (`DRAFT → IN_REVIEW → APPROVED / CHANGES_REQUESTED / REJECTED → PUBLISHED → ARCHIVED`).
- **5 Delivery Modes & Concurrency-Safe Scheduling:** Configurable group capacities, PostgreSQL `SELECT ... FOR UPDATE` atomic seat reservations, FIFO waitlist promotion, 1-on-1 availability & slot booking, UTC/IANA recurring schedule generator, and PostgreSQL `btree_gist` exclusion constraints preventing double-booked instructors.
- **Public Course Marketplace:** 12-filter discovery (keyword, category, subcategory, instructor, academy, price, delivery mode, difficulty, language, rating, availability, start date), sorting, pagination, verified reviews, and strict public/private data boundaries.
- **Enrollment, Checkout & Immutable Financial Ledger:** Integer minor-unit pricing, coupons (workspace vs. platform-funded), tax, provider-agnostic payment adapter with HMAC-SHA256 webhook verification, duplicate webhook deduplication, late-payment auto-refund protection, proportional refunds, and append-only `LedgerEntry` + `Payout` settlement.
- **Student Learning, Live Classroom & Attendance:** Short-lived HMAC-signed video & resource URLs, cohort scheduled section unlocks, progress persistence & resume learning, authorized live meeting links, audited attendance corrections, and CSV exports.
- **Assessments & Verifiable Certificates:** Multi-type quizzes (`MCQ_SINGLE`, `MCQ_MULTI`, `TRUE_FALSE`, `SHORT_ANSWER`), randomized question banks, server-enforced attempt limits & timers, answer-key stripping, assignments with deadlines/feedback/resubmission, multi-gate certificate eligibility, public verification (`/verify/[code]`), and downloadable SVG certificates.
- **Communication & Background Jobs:** 10 notification event types with DB-level `(userId, eventKey)` deduplication, HTML-escaped email templates, PostgreSQL transactional `BackgroundJob` outbox (`/api/jobs/process`), relationship-scoped direct messaging, and course/lesson discussions with audited moderation.
- **Platform Administration & Analytics:** 10-KPI admin dashboard, user suspension with instant session revocation, instructor/academy verification, course moderation, audited ledger adjustments, support case triage, and role-scoped Student/Instructor/Academy/Platform analytics with formula-safe CSV exports.

---

## System Architecture

```mermaid
flowchart TB
  Client[Browser / Mobile / Tablet] --> NextApp[Next.js 15 App Router UI + Server Actions + Route Handlers]
  NextApp --> Auth[Auth & RBAC Layer: Opaque Sessions + Rate Limit + CSRF]
  Auth --> Modules[Modular Domain Services: identity, workspace, catalog, scheduling, billing, learning, assessment, communication, admin, analytics]
  Modules --> Prisma[Prisma ORM + PostgreSQL Transactions & Constraints]
  Prisma --> PG[(Managed PostgreSQL / Neon)]
  Modules --> Adapters[Provider-Agnostic Integration Adapters]
  Adapters --> Pay[Payment Provider]
  Adapters --> Email[Email Provider]
  Adapters --> Media[S3/R2 & Video Provider]
  Adapters --> Meet[Live Meeting Provider]
```

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| Frontend & API | Next.js 15 App Router, React 19, TypeScript (strict) |
| Styling & UI | Tailwind CSS v4, Radix UI / shadcn/ui primitives |
| Database & ORM | PostgreSQL (Neon), Prisma ORM 6 (`btree_gist` + partial unique indexes) |
| Validation & Security | Zod, Node `scrypt` password hashing, SHA-256 opaque cookie sessions, HMAC-SHA256 webhooks |
| Testing | Vitest (unit + live PostgreSQL integration), Playwright (E2E responsive & security) |

---

## Local Setup

### Prerequisites
- Node.js 22+ and npm
- PostgreSQL 15+ (local or managed Neon PostgreSQL)

### Installation

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables
cp .env.example .env
# Edit .env with your DATABASE_URL and random 32+ byte AUTH_SECRET / CRON_SECRET

# 3. Deploy Prisma migrations & generate client
npx prisma migrate deploy
npx prisma generate

# 4. Run development server
npm run dev
```

Open `http://localhost:3000` and verify `/api/health` returns `{"ok":true,"data":{"status":"ok","db":"connected"}}`.

---

## Environment Variable Reference

See [`.env.example`](.env.example) for the complete template. Never commit `.env` or real secrets.

| Variable | Required | Purpose |
| :--- | :---: | :--- |
| `DATABASE_URL` | Yes | PostgreSQL connection string (`sslmode=require` in production) |
| `NEXT_PUBLIC_APP_NAME` | Yes | Public application display name (`Qudraty LMS`) |
| `NEXT_PUBLIC_APP_URL` | Yes | Canonical public URL (`https://...` in production) |
| `AUTH_SECRET` | Yes | 32+ byte cryptographic secret for token signing |
| `CRON_SECRET` | Prod | Bearer token authorizing `/api/jobs/process` cron invocations |
| `PAYMENT_PROVIDER` | Optional | `sandbox` (default) or `stripe` |
| `EMAIL_PROVIDER` | Optional | `console` (default) or `resend` / `smtp` |
| `STORAGE_PROVIDER` / `VIDEO_PROVIDER` | Optional | `local` (default) or `r2` / `s3` / `mux` |

---

## Testing Commands

```bash
# TypeScript strict check
npm run typecheck

# ESLint check
npm run lint

# Unit + Live PostgreSQL Integration tests (Vitest)
npm run test

# Production build
npm run build

# End-to-End browser tests (Playwright against production build)
npm run test:e2e
```

---

## Demo Account Instructions

For security, **no default passwords or pre-seeded credentials are stored in source code or public documentation**. To provision local or staging demo accounts:

1. Register accounts via `/register` for Student, Instructor, and Academy Owner personas.
2. Promote a designated staging administrator via SQL or Prisma Studio (`npx prisma studio`) by inserting a `SUPER_ADMIN`, `COURSE_MODERATOR`, `FINANCE_ADMIN`, or `SUPPORT_AGENT` row in `user_platform_roles` for your staging user ID.
3. Rotate or revoke staging credentials before exposing any public demo environment.

---

## Project Documentation

- [Product Requirements (PRD)](docs/PRODUCT_REQUIREMENTS.md)
- [User Roles & Permissions](docs/USER_ROLES_AND_PERMISSIONS.md)
- [User Journeys](docs/USER_JOURNEYS.md)
- [Domain Model & Business Rules](docs/DOMAIN_MODEL.md)
- [Design System](docs/DESIGN_SYSTEM.md) & [UI Screen Specifications](docs/UI_SCREEN_SPECIFICATIONS.md)
- [System Architecture](docs/SYSTEM_ARCHITECTURE.md) & [ADRs](docs/ARCHITECTURE_DECISIONS.md)
- [Database Design](docs/DATABASE_DESIGN.md) & [API Documentation](docs/API_DOCUMENTATION.md)
- [Deployment & Operations Guide](docs/DEPLOYMENT_GUIDE.md)
- [Test & Security Audit Report](docs/TEST_REPORT.md)
- [Portfolio Presentation](docs/PORTFOLIO_PRESENTATION.md)
- [Implementation Status](docs/IMPLEMENTATION_STATUS.md)

---

## Troubleshooting

- **Prisma advisory lock timeout on Neon PgBouncer pooler (`P1002`):** Run migrations with `PRISMA_SCHEMA_DISABLE_ADVISORY_LOCK=1` (PowerShell: `$env:PRISMA_SCHEMA_DISABLE_ADVISORY_LOCK="1"`) or use Neon's direct (non-pooler) connection string for migrations.
- **Playwright executable missing on Linux/CI:** Run `npx playwright install chromium`. On Windows, `playwright.config.ts` automatically uses system `msedge`.
- **403 Cross-origin error on `PATCH /api/notifications`:** Ensure `NEXT_PUBLIC_APP_URL` matches the host serving the application.
