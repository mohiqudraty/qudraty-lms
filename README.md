# Qudraty LMS

A multi-instructor Learning Management System and Course Marketplace built as a **Modular Monolith** with Next.js App Router, strict TypeScript, PostgreSQL, Prisma ORM, Tailwind CSS, and `shadcn/ui`.

---

## Architecture & Documentation

All product, domain, design, and system architecture specifications live in `docs/`:

- `docs/PRODUCT_REQUIREMENTS.md` — Product vision, 5 delivery models, MVP roadmap
- `docs/USER_ROLES_AND_PERMISSIONS.md` — 11 user types, 4-layer permission matrices, ownership guards
- `docs/USER_JOURNEYS.md` — End-to-end journeys & core operational flows
- `docs/DOMAIN_MODEL.md` — 23 domain concepts, business rules (`BR-01`–`BR-14`), lifecycle diagrams
- `docs/DESIGN_SYSTEM.md` & `docs/UI_SCREEN_SPECIFICATIONS.md` — Visual tokens, 19 primitives, 12 screen specs
- `docs/SYSTEM_ARCHITECTURE.md`, `docs/DATABASE_DESIGN.md`, `docs/API_DOCUMENTATION.md`, `docs/ARCHITECTURE_DECISIONS.md`
- `docs/IMPLEMENTATION_STATUS.md` — Live phase tracker

---

## Local Setup

### Prerequisites
- Node.js `20+` (verified on `v24.20.0`)
- PostgreSQL `16+` (e.g., Neon PostgreSQL or local PostgreSQL with `btree_gist` support)

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env` and fill in your PostgreSQL `DATABASE_URL` and local secrets:
```bash
cp .env.example .env
```
> **Security:** Never commit `.env` or `.env.local` to Git.

### 3. Generate Prisma Client & Run Migrations
```bash
npm run db:generate
npm run db:migrate
```

### 4. Start Development Server
```bash
npm run dev
```
Open `http://localhost:3000` (and check `http://localhost:3000/api/health` to verify PostgreSQL connectivity).

---

## Development Commands

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start Next.js development server |
| `npm run build` | Run production Next.js build |
| `npm run start` | Start production server from `.next` |
| `npm run typecheck` | Run strict TypeScript check (`tsc --noEmit`) |
| `npm run lint` | Run ESLint (`next/core-web-vitals` + strict TS rules) |
| `npm run format:check` | Check Prettier formatting |
| `npm run test` | Run Vitest unit test suite |
| `npm run test:e2e` | Run Playwright E2E test suite |
| `npm run db:generate` | Generate Prisma Client from `prisma/schema.prisma` |
| `npm run db:migrate` | Create/apply PostgreSQL migrations in development |
| `npm run db:deploy` | Apply pending migrations in production |

---

## Folder Structure

```text
qudraty-lms/
├── docs/                 # Product, Domain, Design, Architecture & Test docs
├── prisma/               # PostgreSQL schema & SQL migrations
├── prototype/            # Isolated Phase 03/05 wireframe & design system prototype
├── src/
│   ├── app/              # Next.js App Router: (public), (auth), (dashboard), api/
│   ├── components/ui/    # Reusable shadcn/ui primitives
│   ├── integrations/     # Provider-agnostic external adapter interfaces
│   ├── lib/              # Server-side db, env, logger, errors, validation, utils
│   └── modules/          # 9 bounded-context domain modules (Phases 08–18)
└── tests/
    ├── unit/             # Vitest unit tests
    └── e2e/              # Playwright browser tests
```
