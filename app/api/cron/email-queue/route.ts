import { NextRequest, NextResponse } from "next/server";
import { processEmailQueue, getEmailQuotaStatus } from "@/lib/email/queue";
import crypto from "node:crypto";

/**
 * Scheduled Email Outbox Queue Processor Endpoint.
 * Invoked by Vercel Cron or external webhook scheduler without an always-on server.
 * Protected by CRON_SECRET bearer authorization.
 */
export async function GET(req: NextRequest) {
  return handleCron(req);
}

export async function POST(req: NextRequest) {
  return handleCron(req);
}

async function handleCron(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  const isProd = process.env.NODE_ENV === "production" || process.env.VERCEL === "1";

  // In production, CRON_SECRET is strictly mandatory to prevent unauthorized queue draining
  if (isProd && !cronSecret) {
    return NextResponse.json(
      { error: "Server configuration error: CRON_SECRET must be configured." },
      { status: 500 }
    );
  }

  if (cronSecret) {
    const authHeader = req.headers.get("authorization");
    const customHeader = req.headers.get("x-cron-secret");

    let providedToken = customHeader;
    if (!providedToken && authHeader && authHeader.startsWith("Bearer ")) {
      providedToken = authHeader.slice(7).trim();
    }

    if (!providedToken) {
      return NextResponse.json({ error: "Unauthorized: Missing cron authorization." }, { status: 401 });
    }

    const expectedHash = crypto.createHash("sha256").update(cronSecret).digest();
    const providedHash = crypto.createHash("sha256").update(providedToken).digest();
    if (!crypto.timingSafeEqual(expectedHash, providedHash)) {
      return NextResponse.json({ error: "Unauthorized: Invalid cron secret." }, { status: 401 });
    }
  }

  try {
    const quota = await getEmailQuotaStatus();
    if (quota.remainingToday <= 0) {
      return NextResponse.json({
        success: true,
        message: "Daily Brevo limit of 300 emails reached. Queue processing postponed until next UTC day.",
        quota,
      });
    }

    const result = await processEmailQueue(20);

    return NextResponse.json({
      success: true,
      timestamp: new Date().toISOString(),
      ...result,
      quota: await getEmailQuotaStatus(),
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Failed to process scheduled email queue" },
      { status: 500 }
    );
  }
}
