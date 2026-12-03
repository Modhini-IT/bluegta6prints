# DSC Event Portfolio Platform Architecture

## System Overview

The **DSC Event Portfolio Platform** is an enterprise-grade, zero-cost (₹0 INR) full-stack application built for the Developer Student Community at Sri Venkateswara College of Engineering (SVCE). It unifies public event portfolios, dynamic multi-event registrations, contactless QR attendance check-in, cryptographic PDF certificate generation, and durable Brevo transactional email delivery.

```
                           ┌───────────────────────────────┐
                           │      Public Visitor / User    │
                           └───────────────┬───────────────┘
                                           │
                        ┌──────────────────┴──────────────────┐
                        ▼                                     ▼
               ┌──────────────────┐                  ┌──────────────────┐
               │  Event Portfolio │                  │ Verify / Lookup  │
               │   & RSVP Flow    │                  │  Public Engine   │
               └────────┬─────────┘                  └────────┬─────────┘
                        │                                     │
                        │ HTTP POST /api/events/:id/register  │ GET /api/certificates/:id/download
                        ▼                                     ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                            Next.js 15 App Router                            │
│                                                                             │
│  ┌───────────────────────┐  ┌───────────────────────┐  ┌─────────────────┐  │
│  │  Registration Engine  │  │ Attendance & Check-in │  │ PDF Certificate │  │
│  │ (Capacity/Idempotency)│  │ (QR & Manual Scanner) │  │  Engine (A4 QR) │  │
│  └───────────┬───────────┘  └───────────┬───────────┘  └────────┬────────┘  │
│              │                          │                       │           │
│              └──────────────────────────┼───────────────────────┘           │
│                                         ▼                                   │
│                            ┌────────────────────────┐                       │
│                            │   libSQL / SQLite D1   │                       │
│                            │   Relational Schema    │                       │
│                            └────────────┬───────────┘                       │
│                                         │                                   │
│                                         ▼                                   │
│                            ┌────────────────────────┐                       │
│                            │ Durable Email Outbox   │                       │
│                            │      (email_jobs)      │                       │
│                            └────────────┬───────────┘                       │
└─────────────────────────────────────────┼───────────────────────────────────┘
                                          │
                                          ▼
                         ┌─────────────────────────────────┐
                         │   Brevo Transactional Service   │
                         │    (SMTP Relay 587 / HTTPS)     │
                         └─────────────────────────────────┘
```

## Entity Relationship (ER) Diagram

```mermaid
erDiagram
    EVENTS ||--o{ EVENT_FORM_FIELDS : "defines"
    EVENTS ||--o{ REGISTRATIONS : "receives"
    EVENTS ||--o{ ATTENDANCE_RECORDS : "records"
    EVENTS ||--o{ CERTIFICATES : "confers"
    EVENTS ||--o{ EVENT_GALLERY_ASSETS : "contains"
    REGISTRATIONS ||--o| ATTENDANCE_RECORDS : "attends"
    REGISTRATIONS ||--o{ CERTIFICATES : "earns"
    CERTIFICATES ||--o{ CERTIFICATE_ISSUANCE_EVENTS : "audits"
    ADMIN_USERS ||--o{ ADMIN_SESSIONS : "authenticates"
    ADMIN_USERS ||--o{ AUDIT_LOGS : "logs"

    EVENTS {
        text id PK
        text title
        text slug UK
        text number
        text description
        text detailed_description
        text category
        text status
        text venue
        text academic_year
        text event_date
        integer capacity
        integer is_published
        integer certificate_enabled
    }

    EVENT_FORM_FIELDS {
        text id PK
        text event_id FK
        text field_key
        text label
        text field_type
        integer required
        text options_json
        integer display_order
    }

    REGISTRATIONS {
        text id PK
        text event_id FK
        text full_name
        text email
        text college
        text department
        text year_of_study
        text phone
        text status
        text check_in_code UK
        text answers_json
    }

    ATTENDANCE_RECORDS {
        text id PK
        text registration_id FK,UK
        text event_id FK
        text scanned_by
        text method
        text attended_at
    }

    CERTIFICATES {
        text id PK
        text certificate_number UK
        text registration_id FK
        text event_id FK
        text recipient_name
        text recipient_email
        text category
        text issue_date
        text status
        text revocation_reason
    }

    EMAIL_JOBS {
        text id PK
        text recipient
        text subject
        text template_name
        text payload_json
        text status
        integer attempts
        integer max_attempts
        text next_retry_at
        text idempotency_key UK
    }

    ADMIN_USERS {
        text id PK
        text email UK
        text name
        text password_hash
        text password_salt
        text role
        integer is_active
    }

    RATE_LIMITS {
        text key PK
        integer count
        integer reset_at
    }
```

## Data Lifecycle & Workflows

1. **First-Run Administrator Bootstrap:**
   - Dedicated one-time endpoint (`/api/admin/bootstrap`) and CLI script (`scripts/bootstrap-admin.mjs`).
   - Checks `SELECT COUNT(*) FROM admin_users`; if any account exists, it is permanently locked (403 Forbidden).
   - Generates 16-byte random salt and derives key via `crypto.scryptSync`.

2. **Registration & Authoritative Validation:**
   - Client submits form data to `/api/events/:id/register`.
   - Rate limit check (`checkRateLimitAsync`) prevents burst abuse across serverless instances using atomic upserts on `rate_limits`.
   - Server-side authoritative validation checks capacity, dates, and compound duplicate constraint (`UNIQUE(event_id, email)`).
   - Generates non-guessable cryptographic registration ID (`BP27-7K9M-2X4Q`) and check-in token (`CHK-...`).
   - Atomically inserts registration record and enqueues confirmation job into `email_jobs` with SHA-256 idempotency key.

3. **Attendance Check-in:**
   - Volunteer scans participant QR check-in token or enters registration ID.
   - Database unique constraint on `attendance_records(registration_id)` prevents duplicate check-ins.
   - Status transitions to `attended`.

4. **Certificate Issuance & Verification:**
   - Admin triggers individual or batch issuance for attended participants.
   - Issues cryptographic certificate ID (`CERT-BP27-XXXX-XXXX`), embeds QR code verification link, and enqueues certificate delivery email job.
   - Verification endpoint `/verify/:id` validates status (`valid`, `revoked`, or `not_found`) with minimal PII leakage.
   - Participant lookup `/lookup` requires both Registration ID and exact matching email to prevent enumeration.

5. **Email Dispatch & Free Tier Quota Engine:**
   - Asynchronous worker processes `email_jobs` via Brevo SMTP relay or HTTPS API.
   - Evaluates daily quota (`getEmailQuotaStatus()`) ensuring total emails sent within the current UTC day do not exceed Brevo's 300 emails/day free tier limit.
   - If quota is reached, pending jobs are automatically deferred to the next day without packet loss or billable overage.
   - Exponential backoff with jitter handles transient provider retries without dropping messages.

## Serverless & Zero-Cost Architecture Components

### 1. Database Tier: Turso libSQL Free Tier
- **Zero-Cost Allowances:** Free Starter tier provides:
  - **Storage:** 5 GB total database storage.
  - **Row Reads:** 500 million row reads per month.
  - **Row Writes:** 10 million row writes per month.
  - **Databases:** Up to 100 databases.
  - **Locations:** Up to 3 global edge replication locations.
  - **Durability & PITR:** Continuous commits with 24-hour Point-in-Time Recovery window and full manual SQL dumps via CLI (`turso db dump`).
- **Dialect Compatibility:** Uses `@libsql/client` with parameterized SQL queries.
- **Serverless Guard (`lib/db/index.ts`):** In cloud serverless environments (`VERCEL=1`), the platform asserts that `DATABASE_URL` is configured to a remote `libsql://` or `https://` database. Silent fallbacks to ephemeral `/tmp` or local file storage are strictly rejected with an explicit configuration error to prevent data loss.

### 2. Distributed Rate Limiting: SQLite/libSQL Storage
- **No Redis Dependency:** Instead of a paid managed Redis instance (Upstash/Redis Labs), rate limits are stored in the relational `rate_limits` table.
- **Atomic Operations:** Uses SQLite `INSERT INTO rate_limits (key, count, reset_at) VALUES (?, 1, ?) ON CONFLICT(key) DO UPDATE SET count = CASE WHEN reset_at <= ? THEN 1 ELSE count + 1 END, reset_at = CASE WHEN reset_at <= ? THEN ? ELSE reset_at END RETURNING count, reset_at`.
- **Fault Tolerance:** If database rate limit checks encounter an unexpected error, the platform falls back gracefully to in-memory rate limiting.

### 3. Serverless Outbox Processing: Cloudflare Worker + Vercel Cron
- **Primary 5-Minute Scheduler:** Standalone Cloudflare Worker (`cron-worker/`) executing on a 5-minute Cron Trigger (`*/5 * * * *`) on Cloudflare's ₹0 Free Plan (100,000 requests/day allowance; uses 288/day).
- **Secondary Daily Sweep:** Vercel Hobby Cron configured in `vercel.json` for `0 0 * * *` (once daily at midnight UTC) as an automated daily failsafe, strictly complying with Vercel Hobby's 1/day schedule restriction.
- **Header Authentication:** Protected by `Authorization: Bearer <CRON_SECRET>` verified via SHA-256 pre-hashed constant-time comparison (`crypto.timingSafeEqual`).
- **Queue Draining:** Batches pending email jobs, checks Brevo 300/day quota, and delivers transactional notifications reliably at ₹0 cost.
