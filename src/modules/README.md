# Qudraty LMS — Domain Modules (`src/modules/`)

Each subdirectory represents a bounded context in our Modular Monolith (`docs/SYSTEM_ARCHITECTURE.md`):

- `identity/` — Authentication, users, platform roles, profiles (Phase 08)
- `workspace/` — Individual Instructor & Academy workspaces, memberships, staff permissions (Phase 08–09)
- `catalog/` — Categories, courses, sections, lessons, resources (Phase 09 & 11)
- `scheduling/` — Offerings, cohorts, recurring sessions, 1-on-1 availability & booking slots (Phase 10)
- `enrollment/` — Atomic seat holds, enrollments, waitlists (Phase 12)
- `billing/` — Coupons, payments, webhooks, refunds, commissions, append-only ledger, payouts (Phase 12 & 17)
- `learning/` — Video access, lesson progress, live classroom lobby, attendance (Phase 13–14)
- `assessment/` — Quizzes, assignments, grading, verifiable certificates (Phase 15)
- `moderation/` — Applications, course review queues, reports, audit logs (Phase 17)

## Boundary Rule
Each module exposes `schemas.ts`, `policy.ts`, `repository.ts`, `service.ts`, and `actions.ts`. Cross-module mutations must call the owning module's `service.ts`—never another module's `repository.ts`.
