import { describe, it, expect, vi } from "vitest";
import { triggerEmailQueue, type Env } from "../../cron-worker/src/index";

describe("Cloudflare Worker Email Scheduler Trigger", () => {
  it("fails early when APP_BASE_URL is missing", async () => {
    const result = await triggerEmailQueue({
      APP_BASE_URL: "",
      CRON_SECRET: "secret-123",
    });

    expect(result.success).toBe(false);
    expect(result.error).toContain("Missing APP_BASE_URL");
  });

  it("fails early when CRON_SECRET is missing", async () => {
    const result = await triggerEmailQueue({
      APP_BASE_URL: "https://test.app",
      CRON_SECRET: "",
    });

    expect(result.success).toBe(false);
    expect(result.error).toContain("Missing CRON_SECRET");
  });

  it("sends authenticated POST request with Authorization Bearer header", async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        success: true,
        processed: 3,
        sent: 3,
        failed: 0,
        quota: { remainingToday: 297 },
      }),
    });

    const env: Env = {
      APP_BASE_URL: "https://dsc-events.svce.ac.in",
      CRON_SECRET: "super-secret-token-xyz",
    };

    const result = await triggerEmailQueue(env, mockFetch as unknown as typeof fetch);

    expect(result.success).toBe(true);
    expect(result.statusCode).toBe(200);
    expect(result.data?.processed).toBe(3);

    // Verify fetch arguments
    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [calledUrl, calledInit] = mockFetch.mock.calls[0];
    expect(calledUrl).toBe("https://dsc-events.svce.ac.in/api/cron/email-queue");
    expect(calledInit.method).toBe("POST");
    expect(calledInit.headers["Authorization"]).toBe("Bearer super-secret-token-xyz");
    expect(calledInit.headers["Content-Type"]).toBe("application/json");
  });

  it("handles non-200 responses gracefully without throwing unhandled exceptions", async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      statusText: "Unauthorized",
      json: async () => ({ error: "Invalid cron secret" }),
    });

    const env: Env = {
      APP_BASE_URL: "https://dsc-events.svce.ac.in",
      CRON_SECRET: "wrong-secret",
    };

    const result = await triggerEmailQueue(env, mockFetch as unknown as typeof fetch);

    expect(result.success).toBe(false);
    expect(result.statusCode).toBe(401);
    expect(result.error).toContain("401");
    expect(result.error).toContain("Invalid cron secret");
  });

  it("handles network failure / timeout gracefully", async () => {
    const mockFetch = vi.fn().mockRejectedValue(new Error("Connection reset by peer"));

    const env: Env = {
      APP_BASE_URL: "https://dsc-events.svce.ac.in",
      CRON_SECRET: "valid-secret",
    };

    const result = await triggerEmailQueue(env, mockFetch as unknown as typeof fetch);

    expect(result.success).toBe(false);
    expect(result.error).toContain("Connection reset by peer");
  });

  describe("timingSafeEqualString Cryptography", () => {
    it("returns true for identical strings", async () => {
      const { timingSafeEqualString } = await import("../../cron-worker/src/index");
      const match = await timingSafeEqualString("secret-token-12345", "secret-token-12345");
      expect(match).toBe(true);
    });

    it("returns false for different strings of same length", async () => {
      const { timingSafeEqualString } = await import("../../cron-worker/src/index");
      const match = await timingSafeEqualString("secret-token-12345", "secret-token-99999");
      expect(match).toBe(false);
    });

    it("returns false for different strings of different length", async () => {
      const { timingSafeEqualString } = await import("../../cron-worker/src/index");
      const match = await timingSafeEqualString("short", "much-longer-secret-token");
      expect(match).toBe(false);
    });
  });

  describe("Cloudflare Worker Export Handlers", () => {
    it("handles scheduled cron trigger via ctx.waitUntil", async () => {
      const worker = (await import("../../cron-worker/src/index")).default;
      let waitedPromise: Promise<unknown> | null = null;
      const ctx = {
        waitUntil: vi.fn((p) => {
          waitedPromise = p;
        }),
        passThroughOnException: vi.fn(),
      };

      await worker.scheduled(
        { cron: "*/5 * * * *", scheduledTime: Date.now() },
        { APP_BASE_URL: "https://test.app", CRON_SECRET: "sec" },
        ctx
      );

      expect(ctx.waitUntil).toHaveBeenCalledTimes(1);
      expect(waitedPromise).not.toBeNull();
    });

    it("serves GET /health endpoint correctly", async () => {
      const worker = (await import("../../cron-worker/src/index")).default;
      const req = new Request("http://localhost/health");
      const env: Env = { APP_BASE_URL: "https://test.app", CRON_SECRET: "sec" };
      const ctx = { waitUntil: vi.fn(), passThroughOnException: vi.fn() };

      const res = await worker.fetch(req, env, ctx);
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.status).toBe("healthy");
      expect(data.service).toBe("dsc-email-scheduler");
    });

    it("rejects unauthorized POST /trigger requests with 401", async () => {
      const worker = (await import("../../cron-worker/src/index")).default;
      const req = new Request("http://localhost/trigger", {
        method: "POST",
        headers: { Authorization: "Bearer wrong-token" },
      });
      const env: Env = { APP_BASE_URL: "https://test.app", CRON_SECRET: "correct-token" };
      const ctx = { waitUntil: vi.fn(), passThroughOnException: vi.fn() };

      const res = await worker.fetch(req, env, ctx);
      expect(res.status).toBe(401);
      const data = await res.json();
      expect(data.error).toContain("Unauthorized");
    });
  });
});
