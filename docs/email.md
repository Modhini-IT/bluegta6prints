# Brevo Transactional Email Configuration & Operations

## 1. Provider Credentials & Free-Tier Quota Enforcement

- **Provider:** Brevo (formerly Sendinblue)
- **Account Model:** Free Tier (₹0 INR forever)
- **Daily Free Quota:** Strictly limited to 300 emails per calendar day (9,000/month). Unused quota resets daily at 00:00 UTC.
- **Relay Configuration:**
  - **SMTP Host:** `smtp-relay.brevo.com`
  - **Port:** `587` (STARTTLS) or `465` (SSL/TLS)
  - **User:** `bfa4d1001@smtp-brevo.com`
  - **Password / Key:** Configured in `BREVO_SMTP_KEY` (starts with `xsmtpsib-...`)
  - **Default Verified Sender:** `bfa4d1001@smtp-brevo.com` (or your verified domain `dsc@svce.ac.in`)

### Brevo Key Types & Format Distinction
Brevo generates two distinct key formats:
1. **SMTP Relay Key (`xsmtpsib-...`):** Generated in *SMTP & API > SMTP*. Used exclusively for authenticating SMTP connections to `smtp-relay.brevo.com:587`.
2. **REST API v3 Key (`xkeysib-...`):** Generated in *SMTP & API > API Keys*. Used for HTTP requests to `https://api.brevo.com/v3/smtp/email`.

*Critical Runtime Guard:* If an SMTP relay key (`xsmtpsib-...`) is passed to the HTTPS REST API endpoint, Brevo returns `401 Unauthorized`. `lib/email/transporters.ts` validates key formats to ensure the SMTP adapter connects via TLS socket and only calls the REST API if a valid `xkeysib-` API key is supplied.

## 2. Free-Tier Quota Safeguard & Auto-Deferral

To maintain a strict ₹0 INR budget and prevent account suspension:
- **Authoritative Real-Time Quota Tracking:** The platform queries `SELECT COUNT(*) FROM email_jobs WHERE (status = 'sent' AND sent_at >= ?) OR (status = 'processing' AND updated_at >= ?)` via `getEmailQuotaStatus()`. Counting in-flight `processing` jobs prevents concurrent bursts from exceeding the 300 emails/day threshold.
- **Distributed Optimistic Locking:** Workers claim jobs using `UPDATE email_jobs SET status = 'processing' WHERE id = ? AND status IN ('pending', 'failed')` and check `rowsAffected === 1`, strictly eliminating duplicate email dispatches if multiple crons or manual draining executions overlap.
- **Automatic Deferral:** When `remainingToday <= 0`, `processEmailQueue()` immediately halts queue draining without dropping any records.
- **Next-Day Scheduling:** Pending jobs remain securely in the durable outbox and automatically resume draining once the UTC date rolls over.
- **Admin Dashboard Visual Progress Bar:** The `/admin` dashboard displays a real-time progress bar indicating emails sent today, in-flight processing jobs, remaining quota, and capacity percentage.

## 3. Dual-Adapter Architecture & Resiliency

The platform supports three email modes via `EMAIL_TRANSPORT`:
1. `smtp`: Connects to `smtp-relay.brevo.com:587` via `nodemailer`.
2. `brevo_api`: Directly calls `POST https://api.brevo.com/v3/smtp/email` using `fetch()` when a REST API key (`xkeysib-...`) is provided.
3. `mock`: Logs payloads to the console for unit/integration tests without consuming the daily 300 email quota.

## 4. Durable Outbox & Retry Engine

All transactional dispatches (Registration Confirmation, Certificate Delivery) are decoupled into the `email_jobs` table:
- **Deterministic Idempotency:** SHA-256 hash of `recipient + template + payload` prevents duplicate deliveries across retries.
- **Exponential Backoff:** If Brevo returns a transient error, `next_retry_at` is calculated with exponential backoff and jitter:
  ```
  delay_seconds = min(3600, 30 * 2^(attempts) + rand(0, 15))
  ```
- **Permanent Failure Handling:** After 5 failed attempts (`max_attempts`), status transitions to `failed` and remains inspectable in the Admin Dashboard with error traces.
- **Automated 5-Minute Cron Worker:** A dedicated Cloudflare Worker (`cron-worker/`) triggers `/api/cron/email-queue` every 5 minutes via Cron Triggers (`*/5 * * * *`, authenticated with `CRON_SECRET`), draining pending jobs continuously at ₹0 cost, accompanied by a Vercel Hobby once-daily failsafe sweep (`0 0 * * *`).
- **Manual Queue Draining:** Administrators can trigger immediate draining via `POST /api/admin/email-queue` or `npm run email:process`.
