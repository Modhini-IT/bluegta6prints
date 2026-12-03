// Cloudflare Worker: DSC Transactional Email Queue Scheduler
// Runs on Cloudflare Workers Free Tier (100,000 requests/day, 0 cost).
// Triggers every 5 minutes via Cron Trigger: schedule = "*/5 * * * *".
// Makes an authenticated POST request to /api/cron/email-queue.

export interface Env {
  APP_BASE_URL: string;
  CRON_SECRET: string;
}

export interface ScheduledEvent {
  cron: string;
  scheduledTime: number;
}

export interface ExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
  passThroughOnException(): void;
}

export interface QueueTriggerResult {
  success: boolean;
  statusCode?: number;
  error?: string;
  data?: {
    processed?: number;
    sent?: number;
    failed?: number;
    remainingToday?: number;
    quota?: {
      limit: number;
      sentToday: number;
      remainingToday: number;
      pendingJobs: number;
      failedJobs: number;
    };
  };
}

/**
 * Compares two strings in constant time using Web Crypto SHA-256 digests and bitwise XOR.
 * Mitigates timing side-channel attacks during secret token verification in edge environments.
 *
 * @param a First string to compare
 * @param b Second string to compare
 * @returns True if both strings are byte-for-byte identical, false otherwise
 */
export async function timingSafeEqualString(a: string, b: string): Promise<boolean> {
  const encoder = new TextEncoder();
  const [aBuf, bBuf] = await Promise.all([
    crypto.subtle.digest("SHA-256", encoder.encode(a)),
    crypto.subtle.digest("SHA-256", encoder.encode(b)),
  ]);
  const aBytes = new Uint8Array(aBuf);
  const bBytes = new Uint8Array(bBuf);
  let diff = 0;
  for (let i = 0; i < aBytes.length; i++) {
    diff |= aBytes[i] ^ bBytes[i];
  }
  return diff === 0;
}

/**
 * Triggers the remote email queue processor with timeouts, error handling,
 * and strict credential redaction.
 */
export async function triggerEmailQueue(
  env: Env,
  fetchImpl: typeof fetch = fetch
): Promise<QueueTriggerResult> {
  const baseUrl = env.APP_BASE_URL?.trim()?.replace(/\/+$/, "");
  const cronSecret = env.CRON_SECRET?.trim();

  if (!baseUrl) {
    const errorMsg = "[Email Scheduler] Missing APP_BASE_URL configuration.";
    console.error(errorMsg);
    return { success: false, error: errorMsg };
  }

  if (!cronSecret) {
    const errorMsg = "[Email Scheduler] Missing CRON_SECRET deployment secret.";
    console.error(errorMsg);
    return { success: false, error: errorMsg };
  }

  const targetUrl = `${baseUrl}/api/cron/email-queue`;
  const controller = new AbortController();
  const timeoutMs = 25000; // 25-second timeout, well within Worker limits
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetchImpl(targetUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${cronSecret}`,
        "Content-Type": "application/json",
        "User-Agent": "DSC-Cloudflare-Cron-Worker/1.0",
      },
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!res.ok) {
      let errDetail = "";
      try {
        const body = (await res.json()) as { error?: string };
        if (body?.error) {
          errDetail = `: ${body.error}`;
        }
      } catch {
        // Body was not JSON
      }

      const errorMsg = `HTTP ${res.status} ${res.statusText}${errDetail}`;
      console.error(`[Email Scheduler] Queue trigger failed: ${errorMsg}`);
      return {
        success: false,
        statusCode: res.status,
        error: errorMsg,
      };
    }

    const data = (await res.json()) as QueueTriggerResult["data"];

    // Log high-level summary metrics only (no participant emails or personal details)
    console.info(
      `[Email Scheduler] Completed successfully. Processed: ${data?.processed ?? 0}, Sent: ${data?.sent ?? 0}, Failed: ${data?.failed ?? 0}, Remaining Quota: ${data?.quota?.remainingToday ?? data?.remainingToday ?? "N/A"}`
    );

    return {
      success: true,
      statusCode: res.status,
      data,
    };
  } catch (err: unknown) {
    clearTimeout(timeoutId);
    const error = err as { name?: string; message?: string };
    const isTimeout = error.name === "AbortError";
    const errorMsg = isTimeout
      ? `[Email Scheduler] Request timed out after ${timeoutMs}ms`
      : `[Email Scheduler] Network error: ${error.message || String(err)}`;

    console.error(errorMsg);
    return {
      success: false,
      error: errorMsg,
    };
  }
}

export default {
  /**
   * Cron Trigger handler (invoked every 5 minutes)
   */
  async scheduled(event: ScheduledEvent, env: Env, ctx: ExecutionContext): Promise<void> {
    console.info(
      `[Email Scheduler] Cron triggered: ${event.cron} (scheduled at: ${new Date(event.scheduledTime).toISOString()})`
    );
    ctx.waitUntil(triggerEmailQueue(env));
  },

  /**
   * HTTP fetch handler for manual health checks and administrative trigger
   */
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/health") {
      return new Response(
        JSON.stringify({
          status: "healthy",
          service: "dsc-email-scheduler",
          schedule: "*/5 * * * *",
          plan: "Cloudflare Workers Free (₹0)",
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }
      );
    }

    if (url.pathname === "/trigger" && request.method === "POST") {
      const authHeader = request.headers.get("Authorization");
      const token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7).trim() : null;

      const isAuthorized =
        token && env.CRON_SECRET ? await timingSafeEqualString(token, env.CRON_SECRET) : false;

      if (!isAuthorized) {
        return new Response(
          JSON.stringify({ error: "Unauthorized: Invalid or missing bearer token." }),
          {
            status: 401,
            headers: { "Content-Type": "application/json" },
          }
        );
      }

      const result = await triggerEmailQueue(env);
      return new Response(JSON.stringify(result), {
        status: result.success ? 200 : result.statusCode || 500,
        headers: { "Content-Type": "application/json" },
      });
    }

    return new Response(
      JSON.stringify({
        name: "DSC Email Scheduler Worker",
        description: "5-Minute Zero-Cost Cron Scheduler for DSC Event Platform",
        endpoints: ["GET /health", "POST /trigger (Protected)"],
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }
    );
  },
};
