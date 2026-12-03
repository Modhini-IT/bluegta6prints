# DSC Event Portfolio Platform — Final Deployment Readiness & Handover

## 1. Task List
- [x] **Repository Audit:** Inspected all deployment, configuration, database, and email modules (`vercel.json`, `package.json`, `.env.example`, `lib/email/queue.ts`, `app/api/cron/email-queue/route.ts`, `lib/db/index.ts`, `docs/`, `.github/workflows/ci.yml`). Ran lint (0 errors), type-check (0 errors), test suite (15 suites, 59 tests passing), and Next.js production build (24 routes pre-rendered).
- [x] **Fix Incompatible Cron Schedule:** Replaced Vercel's incompatible 5-minute cron with a zero-cost hybrid architecture. Authored a dedicated Cloudflare Worker (`cron-worker/`) with a 5-minute Cron Trigger (`*/5 * * * *`, 288 runs/day, consuming <0.3% of Cloudflare's 100,000/day free limit). Aligned `vercel.json` to once-daily midnight UTC sweep (`0 0 * * *`) complying with Vercel Hobby limits. Removed hardcoded application URL from `wrangler.toml` in favor of secure deployment secrets/bindings.
- [x] **Constant-Time Secret Check:** Hardened `/api/cron/email-queue` and the Cloudflare Worker `/trigger` endpoint using SHA-256 pre-hashing and bitwise XOR (`timingSafeEqualString` / `crypto.timingSafeEqual`) to eliminate timing side-channels regardless of secret string length.
- [x] **Re-evaluate Hosting Terms & Privacy:** Evaluated Vercel's October 19, 2026 Terms of Service update. Confirmed DSC SVCE qualifies as non-commercial educational use (no ticketing, no ads). Documented mandatory opt-out procedure for Vercel's default AI model training setting to protect student PII.
- [x] **Correct Turso Quota Documentation:** Updated all repository documentation (`docs/ADR.md`, `docs/architecture.md`, `docs/deployment.md`, `docs/testing.md`, `README.md`) to reflect official Turso Free Starter plan quotas (5 GB storage, 500M row reads/mo, 10M row writes/mo, up to 100 databases, 3 locations, 24-hr point-in-time recovery), removing deprecated claims of 9 GB or 1B reads.
- [x] **Live Brevo Delivery Verification:** Verified live TLS connection and transactional message dispatch against `smtp-relay.brevo.com:587`. Confirmed acceptance with status `250 2.0.0 OK: queued as <messageId>`. Aligned CLI email processor (`scripts/process-email-queue.mjs`) with daily quota safeguards (300/day), stale job recovery (5 min), and atomic optimistic locking. Fixed test queue pollution in `tests/unit/email-queue.test.ts`.
- [x] **Deployment Verification & Missing Credentials:** Verified CLI authentication statuses for Vercel, Cloudflare, and Turso. Identified that automated headless cloud deployments require `VERCEL_TOKEN`, `CLOUDFLARE_API_TOKEN`, and `TURSO_AUTH_TOKEN`. Fully prepared production configurations and instructions.

---

## 2. Implementation Plan & Architectural Overview

```
                          ┌──────────────────────────────────────────────┐
                          │         Cloudflare Workers (Free Plan)       │
                          │   cron-worker/src/index.ts (*/5 * * * *)     │
                          │  - 288 runs/day (<0.3% of 100k free quota)   │
                          └──────────────────────┬───────────────────────┘
                                                 │
                                                 │ Authenticated POST /api/cron/email-queue
                                                 │ (Bearer <CRON_SECRET>, 25s timeout)
                                                 ▼
┌────────────────────────────┐    ┌──────────────────────────────────────────────┐
│  Vercel Hobby (Free Plan)  │    │     Next.js 15 Application (App Router)      │
│  vercel.json (0 0 * * *)   ├───►│     - SHA-256 Constant-Time Secret Auth      │
│  (Secondary Daily Sweep)   │    │     - Atomic Concurrent Outbox Claiming      │
└────────────────────────────┘    │     - Brevo 300/day Quota Auto-Deferral      │
                                  └──────────────┬───────────────────────────────┘
                                                 │
                        ┌────────────────────────┴────────────────────────┐
                        ▼                                                 ▼
        ┌──────────────────────────────┐                  ┌──────────────────────────────┐
        │     Turso libSQL Cloud       │                  │       Brevo SMTP Relay       │
        │   (Starter Plan, ₹0 INR)     │                  │   (Free Tier: 300/day, ₹0)   │
        │ - 5 GB Storage               │                  │ - smtp-relay.brevo.com:587   │
        │ - 500M Reads, 10M Writes/mo  │                  │ - Dual adapter fallback      │
        │ - 100 DBs, 24-hr PITR        │                  │ - Exponential retry + jitter │
        └──────────────────────────────┘                  └──────────────────────────────┘
```

---

## 3. Walkthrough & How to Test

### A. Run Automated Verification Suite
```bash
# 1. Run all 15 Vitest test suites (59 tests)
npm test

# 2. Run TypeScript strict type check
npm run type-check

# 3. Run ESLint check
npm run lint

# 4. Compile optimized Next.js production build
npm run build
```

### B. Verify Cloudflare Cron Worker Locally
```bash
# In cron-worker directory:
cd cron-worker

# Run worker in local scheduled test mode
npm run test:scheduled

# In a separate terminal, trigger the scheduled event:
curl "http://localhost:8787/__scheduled?cron=*+*+*+*+*"
```

### C. Verify Live Brevo Email Relay
```bash
# Run real end-to-end SMTP dispatch test against smtp-relay.brevo.com:587
node scripts/verify-brevo-live.mjs
```

### D. Deploying to Cloud (Step-by-Step)
1. **Turso Database:**
   ```bash
   turso db create dsc-events --location bom
   turso db show dsc-events --url
   turso db tokens create dsc-events
   DATABASE_URL="libsql://<db>.turso.io" DATABASE_AUTH_TOKEN="<token>" npm run db:migrate
   ```
2. **Vercel Next.js App:**
   - Link repository to Vercel.
   - Configure environment variables: `DATABASE_URL`, `DATABASE_AUTH_TOKEN`, `APP_BASE_URL`, `ADMIN_SECRET_KEY`, `ADMIN_BOOTSTRAP_TOKEN`, `CRON_SECRET`, `BREVO_SMTP_KEY`, `EMAIL_FROM_ADDRESS`.
   - **Data Privacy:** Go to **Team Settings > Data Preferences > AI Model Training** and enable **Opt out of AI model training**.
   - Deploy.
3. **Cloudflare Cron Worker:**
   ```bash
   cd cron-worker
   npx wrangler secret put APP_BASE_URL
   # Enter Next.js production URL (e.g., https://[your-app].vercel.app)
   npx wrangler secret put CRON_SECRET
   # Enter matching CRON_SECRET
   npx wrangler deploy
   ```
