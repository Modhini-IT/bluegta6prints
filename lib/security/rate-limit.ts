import { NextRequest } from "next/server";
import { getDb } from "@/lib/db";

interface RateLimitRecord {
  count: number;
  resetAt: number;
}

// In-memory rate limiting table (sliding window / fixed window counter)
const store = new Map<string, RateLimitRecord>();

/**
 * Checks whether an action for a given identifier is permitted under the rate limit.
 * Runs in-memory with zero cost and automatic memory pruning.
 */
export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number
): { allowed: boolean; remaining: number; resetMs: number } {
  const now = Date.now();
  const record = store.get(key);

  // Periodic cleanup if store grows large
  if (store.size > 10000) {
    for (const [k, v] of store.entries()) {
      if (v.resetAt <= now) {
        store.delete(k);
      }
    }
  }

  if (!record || record.resetAt <= now) {
    store.set(key, { count: 1, resetAt: now + windowMs });
    return {
      allowed: true,
      remaining: limit - 1,
      resetMs: windowMs,
    };
  }

  if (record.count >= limit) {
    return {
      allowed: false,
      remaining: 0,
      resetMs: Math.max(0, record.resetAt - now),
    };
  }

  record.count += 1;
  return {
    allowed: true,
    remaining: limit - record.count,
    resetMs: Math.max(0, record.resetAt - now),
  };
}

/**
 * Checks rate limit against the persistent database for serverless multi-instance support.
 * Ensures rate limits are shared across all serverless invocations with ₹0 extra infrastructure.
 * Gracefully falls back to local in-memory store if database is unavailable.
 */
export async function checkRateLimitAsync(
  key: string,
  limit: number,
  windowMs: number
): Promise<{ allowed: boolean; remaining: number; resetMs: number }> {
  const now = Date.now();
  try {
    const db = getDb();
    const resetAt = now + windowMs;

    // Single atomic roundtrip upsert with RETURNING in libSQL / SQLite
    const res = await db.execute({
      sql: `INSERT INTO rate_limits (key, count, reset_at)
            VALUES (?, 1, ?)
            ON CONFLICT(key) DO UPDATE SET
              count = CASE WHEN rate_limits.reset_at <= ? THEN 1 ELSE rate_limits.count + 1 END,
              reset_at = CASE WHEN rate_limits.reset_at <= ? THEN excluded.reset_at ELSE rate_limits.reset_at END
            RETURNING count, reset_at`,
      args: [key, resetAt, now, now],
    });

    if (res.rows.length > 0) {
      const currentCount = Number(res.rows[0].count);
      const currentResetAt = Number(res.rows[0].reset_at);
      const allowed = currentCount <= limit;
      return {
        allowed,
        remaining: Math.max(0, limit - currentCount),
        resetMs: Math.max(0, currentResetAt - now),
      };
    }
  } catch {
    // Fall back to memory store if DB check encounters an issue
  }

  return checkRateLimit(key, limit, windowMs);
}

/**
 * Extracts normalized client IP address from NextRequest headers.
 */
export function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim();
  }
  const realIp = req.headers.get("x-real-ip");
  if (realIp) {
    return realIp.trim();
  }
  return "127.0.0.1";
}

/**
 * Validates honeypot fields to prevent automated bot spam submissions.
 * Returns true if the submission is human (honeypot field is empty), false if bot.
 */
export function verifyHoneypot(body: any, honeypotFields: string[] = ["bot_field", "website", "hp_check"]): boolean {
  if (!body || typeof body !== "object") return true;
  for (const field of honeypotFields) {
    if (body[field] && String(body[field]).trim().length > 0) {
      return false; // Bot trapped
    }
  }
  return true;
}
