import { describe, it, expect, beforeAll } from "vitest";
import { getDb, runMigrations } from "@/lib/db";
import { POST as certIssuePost } from "@/app/api/admin/certificates/issue/route";
import { POST as certRevokePost } from "@/app/api/admin/certificates/revoke/route";
import { POST as eventPost } from "@/app/api/events/route";
import { PUT as eventPut } from "@/app/api/events/[id]/route";
import { PUT as regPut } from "@/app/api/admin/registrations/route";
import { GET as regExportGet } from "@/app/api/admin/registrations/export/route";
import { POST as emailQueuePost } from "@/app/api/admin/email-queue/route";
import { NextRequest } from "next/server";
import crypto from "node:crypto";

describe("Admin Role-Based Access Control (RBAC) & Authorization Guards", () => {
  beforeAll(async () => {
    const db = getDb();
    await runMigrations(db);
  });

  it("rejects unauthenticated requests with 401 Unauthorized across admin endpoints", async () => {
    // 1. Certificate Issue
    const reqIssue = new NextRequest("http://localhost:3000/api/admin/certificates/issue", {
      method: "POST",
      body: JSON.stringify({ registrationId: "some-reg" }),
    });
    const resIssue = await certIssuePost(reqIssue);
    expect(resIssue.status).toBe(401);

    // 2. Certificate Revoke
    const reqRevoke = new NextRequest("http://localhost:3000/api/admin/certificates/revoke", {
      method: "POST",
      body: JSON.stringify({ certificateNumber: "CERT-1234", reason: "Fraud" }),
    });
    const resRevoke = await certRevokePost(reqRevoke);
    expect(resRevoke.status).toBe(401);

    // 3. Create Event
    const reqCreateEvent = new NextRequest("http://localhost:3000/api/events", {
      method: "POST",
      body: JSON.stringify({ title: "Unauthorized Event", slug: "unauth-event" }),
    });
    const resCreateEvent = await eventPost(reqCreateEvent);
    expect(resCreateEvent.status).toBe(401);

    // 4. Update Event
    const reqUpdateEvent = new NextRequest("http://localhost:3000/api/events/some-event", {
      method: "PUT",
      body: JSON.stringify({ title: "Updated" }),
    });
    const resUpdateEvent = await eventPut(reqUpdateEvent, { params: Promise.resolve({ id: "some-event" }) });
    expect(resUpdateEvent.status).toBe(401);

    // 5. Update Registration
    const reqUpdateReg = new NextRequest("http://localhost:3000/api/admin/registrations", {
      method: "PUT",
      body: JSON.stringify({ id: "reg-123", status: "attended" }),
    });
    const resUpdateReg = await regPut(reqUpdateReg);
    expect(resUpdateReg.status).toBe(401);

    // 6. Export Registrations
    const reqExport = new NextRequest("http://localhost:3000/api/admin/registrations/export");
    const resExport = await regExportGet(reqExport);
    expect(resExport.status).toBe(401);

    // 7. Flush Email Queue
    const reqFlush = new NextRequest("http://localhost:3000/api/admin/email-queue", { method: "POST" });
    const resFlush = await emailQueuePost(reqFlush);
    expect(resFlush.status).toBe(401);
  });
});
