# Architecture Decision Records (ADR)

## ADR-001: ₹0 INR Total Cost Infrastructure Selection

- **Status:** Accepted
- **Date:** 2026-10-23
- **Context:** The DSC Event Portfolio Platform requires high reliability, sub-second latency for registration bursts during hackathon launches (e.g. Blueprints 2027), cryptographic certificate generation, and transactional email dispatch with a strict ₹0 INR budget.
- **Decision:**
  - **Framework:** Next.js 15 App Router with TypeScript and Tailwind CSS. Aligns with DSC SVCE's existing design system and component architecture.
  - **Database:** libSQL / SQLite with relational SQL migrations. Zero-cost local development with local disk persistence, and 100% dialect compatibility with Cloudflare D1 and Turso free tiers (5GB storage, 500M row reads/mo, 10M row writes/mo, up to 100 databases, ₹0).
  - **Email Transport:** Brevo (formerly Sendinblue) Transactional SMTP/API on free tier (300 emails/day, 9,000/mo) at ₹0 cost, utilizing durable outbox with exponential backoff and jitter.
  - **Certificate Generation:** Pure TypeScript/JavaScript client & server rendering via `pdf-lib` and `qrcode`, generating standards-compliant PDF documents with embedded QR codes without headless browser (Puppeteer/Chromium) overhead.
- **Consequences:** Eliminates monthly cloud hosting bills, prevents cloud vendor lock-in, and avoids paid third-party SaaS dependencies.

---

## ADR-002: Dual-Adapter Email Transport (Brevo SMTP & HTTPS API)

- **Status:** Accepted
- **Date:** 2026-10-23
- **Context:** Brevo provides credentials for SMTP relay (`smtp-relay.brevo.com:587`). Some serverless or edge deployment runtimes (e.g., standard Cloudflare Workers) restrict raw TCP/SMTP sockets without specialized socket bridges.
- **Decision:** Implement a dual-adapter architecture in `lib/email/transporters.ts`:
  1. Default transport: Brevo SMTP via Nodemailer.
  2. Fallback transport: Brevo HTTPS REST API v3 (`https://api.brevo.com/v3/smtp/email`).
  3. Testing transport: Mock console logger.
- **Consequences:** Ensures seamless operation both on Node.js runtimes (utilizing the provided SMTP relay) and serverless/edge environments without incurring costs.

---

## ADR-003: Durable Outbox Pattern for Transactional Notifications

- **Status:** Accepted
- **Date:** 2026-10-23
- **Context:** Network partitions or transient SMTP connection throttling must never block or roll back a participant's registration.
- **Decision:** Decouple registration persistence from email delivery. Submissions write to the database and insert a pending job with a deterministic idempotency key into `email_jobs`. A worker or scheduled execution processes the outbox with exponential backoff and jitter.
- **Consequences:** Registrations succeed in < 50ms. Email delivery failures are visible on the admin dashboard and can be retried without duplicate registration records.

---

## ADR-004: Public Verification Model & Minimal PII Exposure

- **Status:** Accepted
- **Date:** 2026-10-23
- **Context:** QR codes on certificates open a public URL (`/verify/[certificateNumber]`). Exposing participant phone numbers, personal emails, or internal database IDs on a public route violates data privacy principles.
- **Decision:** Public verification displays only the recipient's name, event title, achievement category (e.g., Participation, Winner), issue date, and validity state (`valid` or `revoked`). Participant lookup (`/lookup`) requires both Registration ID and email.
- **Consequences:** Protects participant privacy while providing instant cryptographic tamper verification for recruiters, universities, and judges.

---

## ADR-005: Remote libSQL (Turso) over Local SQLite on Ephemeral Serverless Runtimes

- **Status:** Accepted
- **Date:** 2026-10-23
- **Context:** Serverless environments such as Vercel spin up stateless function containers. If the application connects to a local file path (`file:data/dsc_events.db`), state changes are written to an ephemeral container disk that vanishes upon container suspension or re-allocation.
- **Decision:** Configure remote libSQL over HTTPS/WebSocket via Turso Free Tier (`libsql://...`) for production deployments. Implement an explicit environment guard in `lib/db/index.ts` that throws a fatal configuration error if `VERCEL=1` is detected with a `file:` URL, prohibiting silent fallback to ephemeral storage.
- **Consequences:** Guarantees zero data loss across distributed serverless function instances while remaining 100% within Turso's generous ₹0 free tier (5GB storage, 500M reads/mo, 10M writes/mo, up to 100 databases, and 24-hour point-in-time recovery).

---

## ADR-006: Relational Table Rate Limiting over External Redis

- **Status:** Accepted
- **Date:** 2026-10-23
- **Context:** To protect login, registration, participant lookup, and certificate download endpoints from burst abuse in multi-instance serverless deployments, a shared rate limiter is required. Introducing Upstash or Redis adds third-party dependencies, API key overhead, and potential monthly cost.
- **Decision:** Implement distributed sliding-window rate limiting directly in SQLite/libSQL via the `rate_limits` table with atomic upserts (`ON CONFLICT(key) DO UPDATE`). Wrap with in-memory fallback for local or degraded modes.
- **Consequences:** Eliminates external Redis hosting expenses (maintaining ₹0 INR cost) while providing strict multi-instance rate limiting across Vercel serverless function executions.

---

## ADR-007: First-Run Administrator Bootstrap Locking vs Hardcoded Default Credentials

- **Status:** Accepted
- **Date:** 2026-10-23
- **Context:** Hardcoded default admin credentials in source code or seed files pose a severe vulnerability if deployed without manual modification.
- **Decision:** Eliminate all hardcoded passwords. Introduce a dedicated one-time initialization mechanism via CLI (`npm run admin:bootstrap`) and authenticated API endpoint (`/api/admin/bootstrap`). Check `SELECT COUNT(*) FROM admin_users` at the database level. If any user exists, reject all bootstrap requests with 403 Forbidden.
- **Consequences:** Guarantees that production instances cannot be hijacked via default credentials and ensures a secure, auditable first-run setup.

---

## ADR-008: Brevo Free-Tier Daily Quota (300 emails/day) Safeguard & Auto-Deferral

- **Status:** Accepted
- **Date:** 2026-10-23
- **Context:** Brevo's free tier provides 300 transactional emails per calendar day (resetting at 00:00 UTC). Exceeding this limit causes emails to be rejected or accounts to be paused.
- **Decision:** Implement an authoritative daily counter (`getEmailQuotaStatus()`) that counts emails dispatched within the current UTC day. Prior to processing the queue, the worker verifies `sentToday < limit`. If the limit is reached, jobs are postponed to the next UTC day rather than dropped or failing permanently.
- **Consequences:** Guarantees strict adherence to the ₹0 INR free-tier budget with zero dropped registrations or lost confirmation emails.

---

## ADR-009: Comprehensive CSV Formula Injection Defense across All Control Characters

- **Status:** Accepted
- **Date:** 2026-10-23
- **Context:** Spreadsheet software (Excel, LibreOffice, Google Sheets) interprets cells starting with formulas (`=`, `+`, `-`, `@`) or leading control characters/whitespaces (`\t`, `\r`, `\n`, `\x00`–`\x1F`, `\x7F`, `|`) as executable commands or DDE payloads.
- **Decision:** Harden `sanitizeCsvCell()` in `lib/auth/admin.ts` to neutralize all leading formula symbols, control characters, tabs, spaces, and pipe symbols by prepending an apostrophe (`'`), followed by standard RFC 4180 quote escaping including semicolon delimiter protection.
- **Consequences:** Completely mitigates CSV/DDE injection attacks when event organizers open exported registration or attendance rosters.

---

## ADR-010: Immutable Certificate Lifecycle & Partial Unique Index for Reissuance

- **Status:** Accepted
- **Date:** 2026-10-23
- **Context:** The initial schema enforced `registration_id TEXT UNIQUE NOT NULL`, causing reissuance to overwrite revoked certificates in-place. If an employer or participant scanned the original printed certificate QR code, the system reported "Certificate Record Not Found" rather than identifying it as an officially revoked credential.
- **Decision:** Migrate table constraint in `0003_certificate_lifecycle.sql` to a partial unique index: `CREATE UNIQUE INDEX idx_certificates_active_reg ON certificates(registration_id) WHERE status = 'valid'`. Reissuing inserts a new valid certificate row with a distinct identifier while preserving the revoked certificate and its audit history in `certificate_issuance_events`.
- **Consequences:** Ensures full cryptographic tamper resistance, preserves public verification status for all physical/digital certificates issued, and strictly forbids duplicate active certificates per participant.

---

## ADR-011: Atomic Conditional First-Run Admin Bootstrap Locking

- **Status:** Accepted
- **Date:** 2026-10-23
- **Context:** Check-then-act logic in `/api/admin/bootstrap` was vulnerable to concurrent race conditions during initial setup, where simultaneous requests with different emails could create multiple superadmin accounts.
- **Decision:** Enforce atomic database-level conditional insertion: `INSERT INTO admin_users (...) SELECT ... WHERE NOT EXISTS (SELECT 1 FROM admin_users)` and reject any request with `rowsAffected === 0` as 403 Forbidden.
- **Consequences:** Guarantees absolute single-use bootstrap locking even under high-concurrency automated execution.

---

## ADR-012: Distributed Optimistic Queue Locking & Single-Roundtrip Rate Limiting

- **Status:** Accepted
- **Date:** 2026-10-23
- **Context:** Overlapping cron jobs or manual queue triggers could process the same email jobs simultaneously, dispatching duplicate emails to participants. Additionally, distributed rate limiting executed two separate database round-trips (`INSERT` then `SELECT`) per request, adding latency over remote Turso connections.
- **Decision:** Implement optimistic concurrency control in `processEmailQueue` with atomic claim: `UPDATE email_jobs SET status = 'processing' WHERE id = ? AND status IN ('pending', 'failed')` validating `rowsAffected === 1`. Optimize `checkRateLimitAsync` to a single atomic statement using the SQLite 3.35+ `RETURNING count, reset_at` clause.
- **Consequences:** Eliminates duplicate email dispatch across serverless instances and cuts Turso rate-limiting latency in half.
 
---
 
## ADR-013: Dedicated Cloudflare Worker 5-Minute Scheduler & Vercel Hobby Cron Compliance
 
- **Status:** Accepted
- **Date:** 2026-10-23
- **Context:** Vercel Hobby plan restricts scheduled cron jobs to a maximum frequency of once per day (`0 0 * * *`). The application's previous 5-minute schedule in `vercel.json` (`*/5 * * * *`) violates Hobby plan limits and causes deployment rejection.
- **Decision:** Implement a zero-cost hybrid scheduling model:
  1. A standalone Cloudflare Worker (`cron-worker/`) configured with a 5-minute Cron Trigger (`*/5 * * * *`) on Cloudflare's ₹0 Free Plan (100,000 requests/day). The worker issues authenticated POST requests to `/api/cron/email-queue` using `CRON_SECRET`.
  2. Harden secret verification on `/api/cron/email-queue` using SHA-256 pre-hashing before `crypto.timingSafeEqual` to eliminate timing side-channels.
  3. Align `vercel.json` to a once-daily maintenance cron (`0 0 * * *`), complying 100% with Vercel Hobby limits while providing a secondary automated failsafe sweep.
- **Consequences:** Preserves 5-minute responsive transactional email delivery without exceeding Vercel Hobby limits, maintains strict ₹0 INR recurring cost, and adheres to zero credential leakage policies.
