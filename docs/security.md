# Security Architecture & Implemented Controls

## 1. Authentication & Administrator Bootstrap Governance
- **Zero Hardcoded Credentials:** The repository and seed scripts contain no default or fallback administrative passwords. Initial administrative credentials must be provisioned via the secure bootstrap process.
- **First-Run Administrator Bootstrap Locking:**
  - Dedicated CLI (`npm run admin:bootstrap`) and authenticated API endpoint (`POST /api/admin/bootstrap`).
  - Evaluates `SELECT COUNT(*) FROM admin_users` and executes an **atomic conditional insert**:
    `INSERT INTO admin_users (...) SELECT ... WHERE NOT EXISTS (SELECT 1 FROM admin_users)`
  - If any user exists or another process creates the account concurrently, the request yields `rowsAffected === 0` and is permanently rejected with `403 Forbidden`.
  - API bootstrap requires `ADMIN_BOOTSTRAP_TOKEN` (or `ADMIN_SECRET_KEY`) passed via the `x-bootstrap-token` header or request body, verified via timing-safe buffer comparison.
  - Password complexity enforcement: minimum 10 characters, at least one uppercase letter, one lowercase letter, and one number or symbol.
- **Password Hashing:** Native Node.js `crypto.scryptSync` with 16-byte cryptographically secure random salts and 64-byte derived keys. No dependency on native binary C++ modules.
- **Timing-Attack Resistance:** Password verification and bootstrap/cron token verification use `crypto.timingSafeEqual` to eliminate timing side-channel leakage.
- **Session Tokens:** 32-byte cryptographically secure random tokens (`crypto.randomBytes(32)`). Stored in the database as SHA-256 hashes (`token_hash`) so raw tokens cannot be retrieved via database read compromise.
- **Cookie Security:** Cookies are issued with `HttpOnly`, `SameSite=Lax`, and `Secure` (in production), preventing XSS token harvesting.

## 2. Authorization & Privilege Boundaries (RBAC)
- **Role Hierarchy:**
  - `superadmin`: Full platform control, admin creation, event CRUD, revocation, and system inspection.
  - `admin`: Event editing, registration approvals, certificate issuance, and certificate revocation.
  - `volunteer`: Fast attendance check-in terminal access only.
- **Server-Side Authorization Enforcement:**
  - Every administrative mutation endpoint strictly enforces role-based permissions at the route handler level:
    - Certificate Issuance (`POST /api/admin/certificates/issue`): requires `admin` or `superadmin`.
    - Certificate Revocation (`POST /api/admin/certificates/revoke`): requires `admin` or `superadmin`.
    - Registration Status Updates (`PUT /api/admin/registrations`): requires `admin` or `superadmin`.
    - Registration Data Export (`GET /api/admin/registrations/export`): requires `admin` or `superadmin`.
    - Manual Email Queue Draining (`POST /api/admin/email-queue`): requires `admin` or `superadmin`.
    - Event Creation & Updates (`POST /api/events`, `PUT /api/events/[id]`): requires `admin` or `superadmin`.
  - **Explicit HTTP Status Codes:** Unauthenticated requests yield `401 Unauthorized`; authenticated sessions lacking sufficient role privileges yield `403 Forbidden`. No client-side bypass is possible.

## 3. Distributed Rate Limiting & Denial-of-Service Defense
- **Zero-Cost Serverless Rate Limiting:**
  - Distributed across serverless runtime instances using the relational `rate_limits` table in libSQL/Turso.
  - Employs single-roundtrip atomic SQLite upsert operations with `RETURNING count, reset_at`, halving network latency over remote WAN connections.
  - Automatically cleans expired buckets and falls back to memory-store in local/standalone modes.
- **Protected Endpoints:**
  - Login (`/api/auth/login`): 5 attempts per 15 minutes per IP.
  - Participant Lookup (`/api/lookup`): 10 requests per minute per IP.
  - Event Registration (`/api/events/[id]/register`): 10 registrations per minute per IP.
  - Certificate Download (`/api/certificates/[id]/download`): 20 downloads per minute per IP.

## 4. Injection Protections
- **SQL Injection:** 100% parameterized queries across all endpoints via `@libsql/client` parameterized executions (`sql` + `args`). No raw string interpolation.
- **Comprehensive CSV Formula Injection Defense (CSV Injection / DDE):**
  - Exported participant and attendance CSV rosters pass through `sanitizeCsvCell()`.
  - Neutralizes all formulas (`=`, `+`, `-`, `@`), command pipes (`|`), tab characters (`\t`), newlines (`\n`, `\r`), leading spaces, and ASCII control characters (`\x00`–`\x1F`, `\x7F`) by prepending a single quote (`'`).
  - Standard RFC 4180 double-quote wrapping is applied to all cells containing commas, semicolons, quotes, or newlines.
- **Cross-Site Scripting (XSS):** React auto-escaping for HTML contexts. Strict input sanitization and TypeScript validation across all registration inputs.

## 5. Concurrency & Integrity Controls
- **Duplicate Registration Prevention:** Database-level compound unique constraint `UNIQUE(event_id, email)`.
- **Transactional Attendance Check-in:** Check-in record creation, registration status update, and audit logging are wrapped in a single atomic transaction via `db.batch([ ... ], "write")`.
- **Duplicate Check-in Prevention:** Database-level unique constraint `UNIQUE(registration_id)` on `attendance_records`.
- **Capacity Limits:** Enforced via atomic conditional `INSERT ... SELECT ... WHERE count < capacity` statements.
- **Optimistic Email Queue Claiming:** Distributed workers claim jobs using `UPDATE email_jobs SET status = 'processing' WHERE id = ? AND status IN ('pending', 'failed')` and check `rowsAffected === 1`, strictly preventing duplicate email dispatches.
- **Immutable Certificate Lifecycle & Reissuance:** Relaxes table-level `UNIQUE(registration_id)` in favor of `CREATE UNIQUE INDEX idx_certificates_active_reg ON certificates(registration_id) WHERE status = 'valid'`. Reissuing creates a new valid certificate row while preserving historical revoked certificates for public QR verification and audit logs.
- **Serverless Database Integrity Guard:** `lib/db/index.ts` explicitly detects if running in a serverless platform (`VERCEL=1`) and asserts that `DATABASE_URL` is a remote database (`libsql://` or `https://`). Ephemeral local `file:` databases are rejected at boot to prevent silent data loss.

## 6. Privacy & Minimal PII Disclosure
- Public certificate verification (`/verify/[certificateNumber]`) exposes only the minimum approved data: recipient name, event title, category, issue date, and validity state.
- Phone numbers, email addresses, and internal database primary keys are never displayed publicly.
- Participant lookup (`/lookup`) requires both Registration ID AND matching registered email address to prevent scraping and enumeration attacks.

## 7. Secret Management
- `.gitignore` strictly protects `.env`, `.env*.local`, `BrevoKey.txt`, `*.key`, `*.pem`, and `*.db`.
- Safe template provided in `.env.example` with non-functional placeholders.
- Operational logs explicitly redact API keys, SMTP passwords, and credentials.

