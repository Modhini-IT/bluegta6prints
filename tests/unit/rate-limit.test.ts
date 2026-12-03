import { describe, it, expect, beforeAll } from "vitest";
import { checkRateLimit, checkRateLimitAsync, verifyHoneypot } from "@/lib/security/rate-limit";
import { getDb, runMigrations } from "@/lib/db";

describe("Rate Limiter & Honeypot Security", () => {
  beforeAll(async () => {
    const db = getDb();
    await runMigrations(db);
  });

  it("enforces in-memory rate limiting and tracks remaining requests", () => {
    const key = `test_mem_${Date.now()}`;
    const limit = 3;
    const windowMs = 5000;

    const r1 = checkRateLimit(key, limit, windowMs);
    expect(r1.allowed).toBe(true);
    expect(r1.remaining).toBe(2);

    const r2 = checkRateLimit(key, limit, windowMs);
    expect(r2.allowed).toBe(true);
    expect(r2.remaining).toBe(1);

    const r3 = checkRateLimit(key, limit, windowMs);
    expect(r3.allowed).toBe(true);
    expect(r3.remaining).toBe(0);

    const r4 = checkRateLimit(key, limit, windowMs);
    expect(r4.allowed).toBe(false);
    expect(r4.remaining).toBe(0);
  });

  it("enforces distributed database-backed rate limiting across serverless instances", async () => {
    const key = `test_db_${Date.now()}`;
    const limit = 2;
    const windowMs = 10000;

    const r1 = await checkRateLimitAsync(key, limit, windowMs);
    expect(r1.allowed).toBe(true);
    expect(r1.remaining).toBe(1);

    const r2 = await checkRateLimitAsync(key, limit, windowMs);
    expect(r2.allowed).toBe(true);
    expect(r2.remaining).toBe(0);

    const r3 = await checkRateLimitAsync(key, limit, windowMs);
    expect(r3.allowed).toBe(false);
    expect(r3.remaining).toBe(0);
  });

  it("detects and rejects automated bot submissions using honeypot fields", () => {
    // Normal submission with empty honeypot
    const humanSubmission = {
      fullName: "Alice Human",
      email: "alice@example.com",
      bot_field: "",
    };
    expect(verifyHoneypot(humanSubmission)).toBe(true);

    // Bot submission with filled honeypot
    const botSubmission = {
      fullName: "Spam Bot",
      email: "bot@spam.com",
      bot_field: "http://spam-link.ru",
    };
    expect(verifyHoneypot(botSubmission)).toBe(false);

    const botAlternate = {
      fullName: "Spam Bot 2",
      website: "http://buy-viagra.com",
    };
    expect(verifyHoneypot(botAlternate)).toBe(false);
  });
});
