# Qudraty LMS — Production Deployment & Operations Guide

## 1. Recommended Production Stack

Chosen for Next.js 15 App Router compatibility, zero-ops PostgreSQL reliability, and low startup cost:

| Component | Recommended Provider | Rationale |
| :--- | :--- | :--- |
| **Application Hosting** | Vercel (or Docker on Fly.io / Railway) | Native Next.js 15 App Router, Edge TLS/HTTPS, built-in Cron (`vercel.json`) |
| **Managed PostgreSQL** | Neon PostgreSQL (or AWS RDS / Supabase) | Supports `btree_gist` extension, branching for staging, automatic Point-in-Time Recovery (PITR) |
| **Object Storage** | Cloudflare R2 or AWS S3 | Zero-egress S3-compatible storage for downloadable course resources & attachments |
| **Video Hosting** | Mux or Cloudflare Stream | Signed playback URLs, adaptive HLS streaming, no large video files on app server |
| **Transactional Email** | Resend or AWS SES | High deliverability, webhook bounce tracking, clean fit for `EmailProvider` adapter |
| **Payments** | Stripe (replacing `SandboxPaymentAdapter`) | Signed webhooks (`whsec_...`), partial refunds, Connect payouts |
| **Error Monitoring** | Sentry | Full-stack Next.js server/client error tracking & release tagging |

---

## 2. Production Deployment Procedure (Vercel + Neon)

1. **Provision Separate Environments:** Create distinct Neon branches/databases for `development`, `staging`, and `production`. Never share credentials across environments.
2. **Configure Environment Variables:** Set all required variables from `.env.example` in Vercel Project Settings → Environment Variables (`Production` scope):
   - `DATABASE_URL` (pooled Neon URL with `sslmode=require`)
   - `NEXT_PUBLIC_APP_URL` (`https://lms.yourdomain.com`)
   - `AUTH_SECRET` (fresh 32+ byte secret via `openssl rand -hex 32`)
   - `CRON_SECRET` (fresh 32+ byte secret; Vercel automatically sends `Authorization: Bearer <CRON_SECRET>` to `/api/jobs/process` every 5 minutes per `vercel.json`)
   - Live vendor keys for Stripe, Resend, Cloudflare R2 / S3, Mux / Cloudflare Stream, and Sentry.
3. **Run Database Migrations:** Before routing traffic to a new release, run:
   ```bash
   PRISMA_SCHEMA_DISABLE_ADVISORY_LOCK=1 npx prisma migrate deploy
   ```
4. **Configure Custom Domain & HTTPS:** Attach your domain in Vercel → Domains, verify DNS `A`/`CNAME` records, and confirm automatic TLS certificate provisioning. `next.config.ts` automatically sends `Strict-Transport-Security: max-age=31536000; includeSubDomains` when `NODE_ENV=production`.
5. **Post-Deploy Smoke Verification:**
   - `GET https://lms.yourdomain.com/api/health` → `200 OK` with `db: "connected"` and security headers (`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`).
   - Verify `/login`, `/marketplace`, and `/api/notifications` (`401` unauthenticated).

---

## 3. Production Security Checklist

- [ ] **No Secrets in Source Control:** Verify `.env` is excluded via `.gitignore`; rotate any secret accidentally exposed.
- [ ] **Secure Cookies & HTTPS:** `qudraty_session` is `HttpOnly`, `SameSite=Lax`, and `Secure` in production.
- [ ] **Database Access Restrictions:** Enforce `sslmode=require`, least-privilege DB role, and IP allowlisting where supported.
- [ ] **Verified Webhooks:** Configure live `PAYMENT_WEBHOOK_SECRET` / `STRIPE_WEBHOOK_SECRET` and reject unsigned or replayed webhook payloads.
- [ ] **Protected Admin Accounts:** Restrict `SUPER_ADMIN`, `FINANCE_ADMIN`, `COURSE_MODERATOR`, and `SUPPORT_AGENT` assignments; audit all changes via `audit_logs`.
- [ ] **Horizontal Scaling Note:** Replace in-memory stores in `src/lib/security.ts` (rate limiter) and `src/modules/analytics/cache.ts` (TTL cache) with Redis when running multiple concurrent server instances.

---

## 4. Database Operations (Migration, Backup & Recovery)

### Migration Procedure
- Never run `prisma migrate dev` against production.
- Always run `npx prisma migrate deploy` as a dedicated release step (with `PRISMA_SCHEMA_DISABLE_ADVISORY_LOCK=1` if using a PgBouncer pooler, or against `DIRECT_DATABASE_URL`).
- All 12 migrations in `prisma/migrations/` are strictly forward-only and version-controlled.

### Backup Strategy
1. **Continuous PITR:** Enable Neon automated Point-in-Time Recovery (minimum 7 days retention for staging, 30 days for production).
2. **Scheduled Logical Backups:** Run daily encrypted `pg_dump --format=custom` snapshots to a separate S3/R2 bucket with 30-day lifecycle retention:
   ```bash
   pg_dump "$DIRECT_DATABASE_URL" --format=custom --no-owner --file="qudraty_$(date +%F).dump"
   ```

### Restore & Disaster Recovery Verification
1. Restore into an isolated staging branch monthly to verify backup integrity:
   ```bash
   pg_restore --clean --if-exists --no-owner --dbname="$STAGING_DIRECT_URL" qudraty_YYYY-MM-DD.dump
   ```
2. Validate row counts on critical tables (`users`, `enrollments`, `payments`, `ledger_entries`, `certificates`, `audit_logs`) and verify financial ledger reconciliation (`capturedPaymentsMinor - saleCreditsMinor === 0`).

---

## 5. Monitoring & Alerting

| Signal | Mechanism | Alert Threshold |
| :--- | :--- | :--- |
| **Uptime & DB Connectivity** | External monitor polling `GET /api/health` every 60s | Non-200 or latency > 2000ms for 2 consecutive checks |
| **Application Errors** | Structured JSON logs (`src/lib/logger.ts`) + Sentry | Any 5xx spike or unhandled exception |
| **Payment Failures & Webhooks** | `payments.status = 'FAILED'` & webhook 400/500 logs | > 3 consecutive webhook signature failures or spike in failed captures |
| **Background Jobs** | Query `background_jobs WHERE status = 'FAILED'` | Any job reaching `FAILED` (`attempts >= max_attempts`) |
| **Database Health** | Neon Metrics (CPU, active connections, slow queries) | Connection pool > 80% or query p95 > 500ms |

---

## 6. Troubleshooting

- **Cron `/api/jobs/process` returns `401`:** Verify `CRON_SECRET` is at least 16 characters and matches the `Authorization: Bearer <secret>` header.
- **Migration fails with `btree_gist` permission error:** Ensure the PostgreSQL database user has permission to run `CREATE EXTENSION IF NOT EXISTS btree_gist;` (pre-enabled on Neon).
- **Emails only appear in logs:** Set `EMAIL_PROVIDER` to a production adapter (e.g., Resend) and configure its API key; `ConsoleEmailAdapter` is intentionally non-production.
