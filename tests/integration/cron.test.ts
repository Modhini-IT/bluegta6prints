import { describe, it, expect, beforeAll } from "vitest";
import { GET as cronGet, POST as cronPost } from "@/app/api/cron/email-queue/route";
import { getDb, runMigrations } from "@/lib/db";
import { NextRequest } from "next/server";

describe("Scheduled Email Outbox Cron Security & Execution", () => {
  beforeAll(async () => {
    process.env.EMAIL_TRANSPORT = "mock";
    process.env.CRON_SECRET = "secure-cron-secret-2027";
    const db = getDb();
    await runMigrations(db);
  });

  it("rejects unauthorized cron invocations without valid authorization token", async () => {
    // Missing token
    const reqMissing = new NextRequest("http://localhost:3000/api/cron/email-queue", {
      method: "GET",
    });
    const resMissing = await cronGet(reqMissing);
    expect(resMissing.status).toBe(401);

    // Invalid token
    const reqWrong = new NextRequest("http://localhost:3000/api/cron/email-queue", {
      method: "GET",
      headers: { authorization: "Bearer invalid-secret" },
    });
    const resWrong = await cronGet(reqWrong);
    expect(resWrong.status).toBe(401);
  });

  it("accepts authorized cron invocations via Bearer authorization", async () => {
    const req = new NextRequest("http://localhost:3000/api/cron/email-queue", {
      method: "GET",
      headers: { authorization: "Bearer secure-cron-secret-2027" },
    });
    const res = await cronGet(req);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.success).toBe(true);
    expect(data.quota).toBeDefined();
  });

  it("accepts authorized cron invocations via x-cron-secret header", async () => {
    const req = new NextRequest("http://localhost:3000/api/cron/email-queue", {
      method: "POST",
      headers: { "x-cron-secret": "secure-cron-secret-2027" },
    });
    const res = await cronPost(req);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.success).toBe(true);
    expect(data.quota).toBeDefined();
  });
});
