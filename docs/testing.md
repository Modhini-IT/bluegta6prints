# Testing Strategy & Quality Verification Record

## 1. Test Suite Architecture

Automated tests are authored in TypeScript and executed using Vitest.

### Commands
- Run all tests: `npm run test`
- Run type checker: `npm run type-check`
- Run production build: `npm run build`

## 2. Test Coverage & Verification Areas

| Test File | Type | Areas Tested | Result |
| :--- | :--- | :--- | :--- |
| `tests/unit/registration-id.test.ts` | Unit | Cryptographic ID generation, prefix formatting, character collision resistance, check-in token randomness | **PASS (3/3)** |
| `tests/unit/csv-sanitizer.test.ts` | Unit | CSV formula injection mitigation (`=`, `+`, `-`, `@`), command pipes (`|`), tabs (`\t`), newlines (`\n`, `\r`), leading whitespace, ASCII control chars (`\x00`–`\x1F`, `\x7F`), quote escaping, null safety | **PASS (8/8)** |
| `tests/unit/auth.test.ts` | Unit | `crypto.scryptSync` password hashing, salt generation, timing-safe equality verification | **PASS (3/3)** |
| `tests/unit/email-queue.test.ts` | Unit | Idempotency key conflict resolution, durable outbox insertion, batch processing | **PASS (2/2)** |
| `tests/unit/email-transporter.test.ts` | Unit | SMTP connection options, Brevo API key format validation (`xsmtpsib-` vs `xkeysib-`), mock provider execution | **PASS (3/3)** |
| `tests/unit/rate-limit.test.ts` | Unit | Distributed atomic SQLite sliding window rate limiting, window expiry reset, distinct IP isolation | **PASS (3/3)** |
| `tests/unit/email-quota.test.ts` | Unit | Daily sent count tracking, Brevo 300/day free tier quota enforcement, job deferral to next UTC day | **PASS (2/2)** |
| `tests/integration/registration.test.ts` | Integration | End-to-end registration persistence, capacity limits, duplicate registration rejection, participant lookup | **PASS (4/4)** |
| `tests/integration/attendance.test.ts` | Integration | Contactless check-in via QR check-in token, duplicate check-in prevention, status transition | **PASS (2/2)** |
| `tests/integration/certificate.test.ts` | Integration | Actual PDF byte generation (`%PDF-` header), public verification status, certificate revocation audit trail | **PASS (2/2)** |
| `tests/integration/flaws.test.ts` | Integration | Concurrent capacity race conditions, certificate reissue tamper resistance with preserved historical revoked certificates, participant lookup PII protection, permanent queue retry failure, concurrent email queue claim duplicate prevention, CSV formula injection in exports | **PASS (6/6)** |
| `tests/integration/bootstrap.test.ts` | Integration | First-run admin creation, single-use locking (403 on subsequent calls), concurrent bootstrap race condition rejection, token authorization validation, password complexity enforcement, status endpoint | **PASS (6/6)** |
| `tests/integration/admin-rbac.test.ts` | Integration | Server-side role-based access control across all administrative mutation routes (401 unauthenticated, 403 unauthorized for volunteer role) | **PASS (1/1)** |
| `tests/integration/cron.test.ts` | Integration | Scheduled email outbox cron security (401 on missing/invalid token), SHA-256 constant-time Bearer and custom header authentication, quota monitoring | **PASS (3/3)** |
| `tests/unit/cloudflare-cron-worker.test.ts` | Unit | Cloudflare Worker 5-minute scheduler: environment validation, authenticated POST dispatch with Bearer token, non-200 error handling, timeout and network failure resilience, SHA-256 constant-time secret comparison (`timingSafeEqualString`), scheduled trigger handling via `ctx.waitUntil`, and HTTP `/health` & `/trigger` routing | **PASS (11/11)** |

**Total:** 15 Test Files, 59 Automated Tests, 100% Passing.

## 3. Production Build & Static Analysis Record

- `tsc --noEmit`: 0 errors.
- `next lint`: 0 ESLint warnings or errors.
- `next build`: 26 static and dynamic routes compiled cleanly, static page generation and serverless functions verified.
- Database Isolation: Vitest test runs are strictly routed to `data/dsc_events_test.db` via `vitest.config.ts`, ensuring test fixtures cannot mutate or pollute the primary development ledger (`data/dsc_events.db`).
- Brevo SMTP Connection & Live Delivery: Verified via `scripts/test-smtp.mjs` and `scripts/verify-brevo-live.mjs` against `smtp-relay.brevo.com:587` with acceptance status `250 2.0.0 OK: queued`.
- Rate Limiting: Distributed SQLite `rate_limits` schema validated with atomic `RETURNING count, reset_at` in a single network round-trip.
- Quota Management: Brevo 300/day limit automatically tracks sent and in-flight processing jobs, deferring subsequent jobs without data loss.
- Outbox Processing: CLI worker (`scripts/process-email-queue.mjs`) successfully claimed and delivered outbox jobs with atomic locking and exponential backoff retry.

## 4. Visual QA & Responsive Polish Record

- **Tested Routes (9):**
  1. `/` (Flagship Overview & Blueprints Showcase)
  2. `/events` (Active & Past Events Gallery)
  3. `/events/blueprints-27` (Flagship Registration & Track Selection)
  4. `/lookup` (Participant Self-Service Registration & Check-in Pass Lookup)
  5. `/verify` (Public Digital Credential Verification Search)
  6. `/contact` (Department & Community Contact Channels)
  7. `/privacy` (Privacy Policy & Data Retention Disclosures)
  8. `/admin` (Operations Portal & Role-Based Management)
  9. `/admin/attendance` (Direct Fast Check-in Terminal Redirect & Tab Sync)

- **Tested Responsive Viewports (5):**
  - `320px` (Ultra-compact mobile / iPhone SE)
  - `390px` (Standard modern mobile / iPhone 14/15/16)
  - `768px` (Tablet portrait / iPad)
  - `1024px` (Tablet landscape / small laptop)
  - `1440px` (Desktop wide display)

- **Responsive & Design Tokens Audit:**
  - **Zero Horizontal Scrolling:** Header brand subtitle hidden on compact mobile screens, touch CTA buttons stacked vertically (`flex-col sm:flex-row`), action controls padded ergonomically with full register drawer support.
  - **Monochrome Editorial Theme Enforcement:** Purged all non-monochrome colored utility classes (`emerald-*`, `rose-*`, `amber-*`, `blue-*`, `purple-*`) across registration forms, event badges, status tags, certificate verification panels, and attendance check-in terminal. Styled consistently using high-contrast `#111111`, `#FFFFFF`, `#FAFAFA`, `#F5F5F5`, and `#E5E5E5`.
  - **Admin Attendance Route (`/admin/attendance`):** Created direct route redirecting to `/admin?tab=attendance` and synchronized tab state to URL query parameter so volunteers immediately land on the Check-in Terminal.
  - **Modal Accessibility:** Added Escape key dismissal, `role="dialog"`, `aria-modal="true"`, `aria-labelledby`, and explicit close buttons with `aria-label`.

