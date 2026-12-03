# ₹0 Zero-Cost Deployment & Operations Guide

## 1. Hosting Architecture on Free Tier

The platform is designed to run entirely on documented zero-cost infrastructure:
- **Application & Serverless API:** Vercel Hobby Free Tier or Cloudflare Pages / Workers (₹0/mo).
- **Relational Database:** 
  - Local / Staging: Embedded libSQL SQLite (`file:data/dsc_events.db`).
  - Production: Turso Free Starter Tier (5GB storage, 500M row reads/mo, 10M row writes/mo, up to 100 databases, ₹0) or Cloudflare D1 (5GB storage, 5M reads/day, ₹0).
- **Email Delivery:** Brevo Free Tier (300 transactional emails/day, ₹0).
- **Source Control & CI:** GitHub Free Tier & GitHub Actions (2,000 CI minutes/mo, ₹0).

## 2. Local Environment Setup

### Prerequisites
- Node.js >= 18.x (Node 24 recommended)
- npm >= 9.x

### Step-by-Step Local Run
```bash
# 1. Clone repository
git clone https://github.com/VanarpSuriv/dsc-event-platform.git
cd dsc-event-platform

# 2. Install dependencies
npm install

# 3. Configure environment variables
cp .env.example .env
# Edit .env with your Brevo SMTP key and admin credentials

# 4. Run database migrations
npm run db:migrate

# 5. Seed initial data (Blueprints'27, HackCraft, demo credentials)
npm run db:seed

# 6. Start development server
npm run dev
# Open http://localhost:3000
```

## 3. Production Deployment (Vercel / Cloudflare)

## 3. Production Deployment (Vercel Free Tier + Turso libSQL)

### Step 1: Provision Free Turso Database (₹0 INR)
1. Install Turso CLI or log in at [turso.tech](https://turso.tech):
   ```bash
   turso auth login
   ```
2. Create a database in your preferred region (e.g., `bom` for Mumbai, India):
   ```bash
   turso db create dsc-events --location bom
   ```
3. Retrieve your database URL and generate an authentication token:
   ```bash
   turso db show dsc-events --url
   # Outputs: libsql://dsc-events-[username].turso.io

   turso db tokens create dsc-events
   # Outputs: eyJhbGci...
   ```
4. Run relational schema migrations against your remote Turso database:
   ```bash
   DATABASE_URL="libsql://dsc-events-[username].turso.io" DATABASE_AUTH_TOKEN="eyJhbGci..." npm run db:migrate
   ```

### Step 2: Deploy to Vercel (₹0 INR)
1. Push your repository to GitHub (`VanarpSuriv/dsc-event-platform`).
2. Log in to [vercel.com](https://vercel.com) using GitHub and import the repository.
3. In **Project Settings > Environment Variables**, configure:
   - `DATABASE_URL`: `libsql://dsc-events-[username].turso.io`
   - `DATABASE_AUTH_TOKEN`: `eyJhbGci...`
   - `APP_BASE_URL`: `https://[your-app-name].vercel.app`
   - `ADMIN_SECRET_KEY`: Generate a secure 32+ character random secret (e.g., `openssl rand -hex 32`)
   - `ADMIN_BOOTSTRAP_TOKEN`: Secret token used to authorize the initial admin creation
   - `CRON_SECRET`: Random 32+ character secret for authenticating Vercel cron executions
   - `EMAIL_TRANSPORT`: `smtp`
   - `BREVO_SMTP_HOST`: `smtp-relay.brevo.com`
   - `BREVO_SMTP_PORT`: `587`
   - `BREVO_SMTP_USER`: `bfa4d1001@smtp-brevo.com`
   - `BREVO_SMTP_KEY`: Your Brevo SMTP Relay key (`xsmtpsib-...`)
   - `EMAIL_FROM_ADDRESS`: `bfa4d1001@smtp-brevo.com`
   - `EMAIL_FROM_NAME`: `DSC SVCE`
4. Click **Deploy**. Vercel compiles the Next.js application, configures the `/api/cron/email-queue` cron task per `vercel.json`, and deploys to global edge nodes.

### Step 3: First-Run Administrator Bootstrap
Once deployed, initialize your first administrator account:
- **Via Web Interface:**
  1. Navigate to `https://[your-app-name].vercel.app/admin`.
  2. The page detects an uninitialized database and displays the **First-Run Administrator Bootstrap** form.
  3. Enter your administrator email, full name, secure password (>=10 chars), and `ADMIN_BOOTSTRAP_TOKEN`.
  4. Submit to create the primary `superadmin`. Once created, the bootstrap mechanism is permanently locked (403 Forbidden).
- **Via cURL / API:**
  ```bash
  curl -X POST https://[your-app-name].vercel.app/api/admin/bootstrap \
    -H "Content-Type: application/json" \
    -H "x-bootstrap-token: <YOUR_ADMIN_BOOTSTRAP_TOKEN>" \
    -d '{"email":"lead@dsc-svce.in","name":"Lead Organizer","password":"YourSuperSecurePassword2027!"}'
  ```

### Step 4: Scheduled Background Processing (Cloudflare Worker + Vercel Daily Sweep)

Vercel Hobby plan restricts scheduled cron jobs to **once per calendar day** (`0 0 * * *`). To maintain responsive 5-minute email queue processing at ₹0 cost, the architecture uses a dedicated Cloudflare Worker:

1. **Primary 5-Minute Scheduler (Cloudflare Worker Free Plan):**
   - Location: `cron-worker/`
   - Schedule: Every 5 minutes (`*/5 * * * *`) via Cloudflare Cron Triggers.
   - Deploy:
     ```bash
     cd cron-worker
     npx wrangler secret put CRON_SECRET
     npx wrangler deploy
     ```
   - Consumption: 288 requests/day (<0.3% of Cloudflare's 100,000 free requests/day).
2. **Secondary Daily Sweep (Vercel Hobby Cron):**
   - Configured in `vercel.json`:
     ```json
     {
       "framework": "nextjs",
       "crons": [
         {
           "path": "/api/cron/email-queue",
           "schedule": "0 0 * * *"
         }
       ]
     }
     ```
   - Complies 100% with Vercel Hobby limits (1 cron/day) and provides an automated midnight UTC failsafe.

### Step 5: Hosting Terms of Service & Privacy Compliance

Vercel updated its Terms of Service on October 19, 2026. Prior to production launch:

1. **Non-Commercial Verification:**
   - Under Vercel's Fair Use Guidelines, Hobby accounts are strictly for personal or non-commercial use.
   - DSC SVCE operates as a college student technical community providing free educational events (Blueprints'27, workshops). The platform does **not** process payments, sell tickets, or display paid corporate advertisements. It qualifies under educational, non-commercial use.
   - *Policy Boundary:* If ticket fees or paid sponsorships are ever accepted in the future, the platform must migrate to a paid tier or Cloudflare Workers.
2. **Mandatory AI Model Training Opt-Out:**
   - By default, Vercel Hobby accounts opt in to allowing customer content, deployment data, and telemetry to be used for AI/ML model training.
   - **Action Required:** Navigate to **Vercel Dashboard > Team/Account Settings > Data Preferences > AI Model Training** and toggle **Opt out of AI model training** to ensure student event data and telemetry are protected.

## 4. Backup & Disaster Recovery (₹0)

- **Turso Remote Database Backup & PITR:**
  - **Point-in-Time Recovery (PITR):** Turso Free Starter Tier includes continuous commit logging with a **24-hour retention window**. Restore state to any timestamp within 24 hours:
    ```bash
    turso db create dsc-events-restored --from-db dsc-events --timestamp 2026-10-23T12:00:00Z
    ```
  - **Manual SQL Export:** Export full SQL dumps anytime:
    ```bash
    turso db dump dsc-events > backup-$(date +%Y%m%d).sql
    ```
  - **Starter Tier Allowances:** 5 GB storage, 500M row reads/mo, 10M row writes/mo, up to 100 databases, and 3 global locations.
- **Local SQLite Development Backup:**
  - For local runs using `data/dsc_events.db`:
    ```bash
    sqlite3 data/dsc_events.db ".backup 'data/backup-$(date +%Y%m%d).db'"
    ```
- **Instant Rollback:**
  - Vercel and Cloudflare maintain immutable deployment builds; any prior deployment can be restored instantly with one click.
