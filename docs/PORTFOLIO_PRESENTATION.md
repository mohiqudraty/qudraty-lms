# Qudraty LMS — Portfolio Presentation & Live Demo Guide

## 1. Project Overview

**Qudraty LMS** is a full-stack, multi-tenant **Learning Management System and Course Marketplace** engineered across 20 disciplined software development phases—from Product Discovery, Role/Journey Mapping, Low-Fidelity Prototyping, Domain-Driven Design, and UI Design System through Modular Monolith Implementation, Live PostgreSQL Concurrency Testing, Security Hardening, and Production DevOps Readiness.

### Key Architectural Differentiator
Unlike basic CRUD course platforms, Qudraty LMS separates **Course** (reusable curriculum), **Course Offering** (commercial launch, delivery mode, configurable capacity, pricing), and **Session** (scheduled live class or 1-on-1 booking). A single course can run simultaneously as an 8-person cohort, a 50-person group class, private 1-on-1 bookable slots, self-paced video, and hybrid learning—backed by PostgreSQL `FOR UPDATE` seat locks and `btree_gist` schedule overlap prevention.

---

## 2. Highlights & Engineering Proof Points

- **41 App Router Pages & API Endpoints** built with Next.js 15, React 19, and strict TypeScript (0 errors, 0 ESLint warnings).
- **12 Forward-Only PostgreSQL Migrations** deployed on Neon PostgreSQL with database-enforced invariants (`btree_gist` exclusion constraints, partial unique active-enrollment indexes, composite `(userId, eventKey)` notification deduplication).
- **Immutable Integer Minor-Unit Financial Ledger:** Gross revenue, net revenue, recognized commission, refunds, pending/paid instructor earnings, audited adjustments, and atomic payout settlement.
- **Verified Quality:** **43/43 Vitest** unit + live Neon integration tests and **8/8 Playwright** Chromium E2E tests (Desktop, Tablet, Mobile, security headers, auth guards, keyboard accessibility).

---

## 3. Visual Artifacts & Screenshots

- **Low-Fidelity Prototype Captures (Phase 03):** [`docs/prototype-screenshots/`](prototype-screenshots/) (7 screens covering public marketplace, student portal, instructor course/offering builder, academy management, and admin moderation).
- **High-Fidelity Design System Captures (Phase 05):** [`docs/design-system-screenshots/`](design-system-screenshots/) (6 Desktop & Mobile showcase captures verifying WCAG 2.1 AA tokens and responsive layouts).

---

## 4. 5-Minute Demo Video Outline

1. **0:00–0:45 — Marketplace & Multi-Offering Discovery:** Tour `/`, `/marketplace` (12 filters), and `/catalog/[slug]` comparing Self-Paced, 8-Seat Group, 50-Seat Group, and 1-on-1 offerings on one course.
2. **0:45–1:45 — Instructor & Academy Workspace:** Create a course in `/courses/new`, build & reorder lessons in `/courses/[courseId]`, launch multiple offerings & recurring schedules in `/courses/[courseId]/offerings`, and configure 1-on-1 availability in `/instructor/scheduling`.
3. **1:45–2:45 — Enrollment, Checkout & Student Learning:** Enroll via `/checkout/[offeringId]`, enter `/student/learn/[enrollmentId]` (signed media URLs, progress tracking, resume learning), attend live classes (`/student/classes`), and complete quizzes/assignments (`/student/assessments`).
4. **2:45–3:45 — Verifiable Certificates & Communications:** Open public certificate verification at `/verify/[code]` + SVG download; show deduplicated notifications (`/notifications`) and scoped messaging (`/messages`).
5. **3:45–5:00 — Platform Admin, Finance & Analytics:** Review course moderation, verification queues, immutable payout settlement, audit logs in `/admin`, and 5-part revenue analytics + CSV export in `/analytics`.

---

## 5. Live Demo Verification Checklist

- [ ] `/api/health` returns `200 OK` with `db: "connected"` and security headers
- [ ] Unauthenticated `/admin`, `/analytics`, `/student` redirect to `/login`
- [ ] Public `/`, `/marketplace`, `/categories`, `/verify/[code]` render cleanly on Desktop, Tablet, and Mobile
- [ ] Staging demo accounts provisioned cleanly (zero hardcoded passwords in repo)
- [ ] Sandbox payment / console email adapters clearly labeled if live vendor keys are not yet attached
