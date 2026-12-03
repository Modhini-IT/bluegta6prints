# DSC Email Queue Scheduler (Cloudflare Worker)

Zero-cost, dedicated cron scheduler for the DSC Event Portfolio Platform.

## 1. Overview & Architecture

- **Host:** Cloudflare Workers (Free Plan, ₹0 INR)
- **Schedule:** Every 5 minutes (`*/5 * * * *`) via Cloudflare Cron Triggers
- **Target Endpoint:** `POST https://<your-app-domain>/api/cron/email-queue`
- **Authentication:** Bearer token (`CRON_SECRET`) with SHA-256 constant-time comparison
- **Resource Footprint:** 
  - 288 executions per day
  - Consumes <0.3% of Cloudflare's 100,000 free requests/day
  - Wall-clock timeout: 25 seconds
  - Sub-millisecond CPU time (well within the 10ms limit)

## 2. Why Cloudflare Workers for Scheduling?

Vercel Hobby plan restricts scheduled cron jobs to a maximum frequency of **once per day** (`0 0 * * *`). Deploying a 5-minute cron on Vercel Hobby violates plan limits.

By separating the 5-minute scheduler into a lightweight Cloudflare Worker:
1. **Total Recurring Cost Remains ₹0:** Cloudflare Workers Free Tier includes up to 3 Cron Triggers per worker, running as frequently as once every minute.
2. **Decoupled Architecture:** The Next.js platform remains on Vercel (or any other host), exposing a standard protected `/api/cron/email-queue` endpoint.
3. **Resiliency:** Vercel retains an optional daily sweep cron (`0 0 * * *` in `vercel.json`) as a failsafe, while Cloudflare Workers handles the active 5-minute polling.

## 3. Configuration & Secrets

The worker requires two environment configurations:
- `APP_BASE_URL`: The production URL of the Next.js application (e.g. `https://dsc-events.svce.ac.in` or `https://[your-app].vercel.app`). Configured via Cloudflare dashboard or `wrangler secret put`. Never store this in source control.
- `CRON_SECRET`: Cryptographically random secret matching `CRON_SECRET` configured in the Next.js platform. Never store this in source control.

### Setting Secrets via Wrangler CLI:
```bash
cd cron-worker
npx wrangler secret put APP_BASE_URL
# Enter your Next.js application base URL (e.g. https://[your-app].vercel.app)

npx wrangler secret put CRON_SECRET
# Enter the identical secret string as set in Vercel's CRON_SECRET
```

## 4. Local Testing

You can simulate Cron Triggers locally without deploying:

```bash
# 1. Start local dev server with scheduled test support
npm run test:scheduled
# Or: npx wrangler dev --test-scheduled

# 2. In another terminal, trigger the scheduled event:
curl "http://localhost:8787/__scheduled?cron=*+*+*+*+*"

# 3. Test the HTTP trigger endpoint:
curl -X POST http://localhost:8787/trigger \
  -H "Authorization: Bearer <YOUR_LOCAL_CRON_SECRET>"
```

## 5. Deployment

Deploy to Cloudflare's global edge network:
```bash
cd cron-worker
npx wrangler deploy
```

Once deployed:
1. Navigate to **Cloudflare Dashboard > Workers & Pages > dsc-email-scheduler**.
2. Under **Settings > Variables and Secrets**, verify `APP_BASE_URL` and `CRON_SECRET`.
3. Under **Settings > Triggers**, verify the Cron Trigger is active with pattern `*/5 * * * *`.
4. Monitor live execution logs with:
   ```bash
   npx wrangler tail
   ```

## 6. Security & Privacy Guarantees

- **No Credential Logging:** Secrets, Bearer tokens, participant emails, and Brevo keys are never logged in console outputs or Cloudflare analytics.
- **Fail-Safe Response Handling:** Non-200 responses log status codes and error categories without dumping payload bodies.
- **Constant-Time Verification:** Both the Next.js endpoint and the Worker `/trigger` handler validate incoming tokens using constant-time comparison (`crypto.timingSafeEqual` in Node / `timingSafeEqualString` with Web Crypto SHA-256 and bitwise XOR in the Worker), preventing timing side-channel attacks.
