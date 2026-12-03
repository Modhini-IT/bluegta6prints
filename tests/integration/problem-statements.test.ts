import { beforeAll, beforeEach, afterAll, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { getDb, runMigrations } from "@/lib/db";

vi.mock("@/lib/auth/admin", () => ({ getAuthenticatedAdmin: vi.fn() }));

import { getAuthenticatedAdmin } from "@/lib/auth/admin";
import { GET as publicList } from "@/app/api/problem-statements/route";
import { GET as publicDetail } from "@/app/api/problem-statements/[id]/route";
import { GET as publicAttachment } from "@/app/api/problem-statements/[id]/attachments/[attachmentId]/route";
import { GET as adminList, POST as createStatement } from "@/app/api/admin/problem-statements/route";
import { PUT as updateStatement, DELETE as deleteStatement } from "@/app/api/admin/problem-statements/[id]/route";
import { PUT as reorderStatements } from "@/app/api/admin/problem-statements/reorder/route";
import { POST as uploadAttachments } from "@/app/api/admin/problem-statements/[id]/attachments/route";

const admin = { id: "problem-statement-test-admin", email: "admin@example.test", name: "Test Admin", role: "admin" as const };
const getAdmin = vi.mocked(getAuthenticatedAdmin);

function statementInput(missionNumber: string) {
  return {
    missionNumber,
    title: `Test briefing ${missionNumber}`,
    track: "Test track",
    shortDescription: "A short description for an integration test.",
    problemStatement: "Full official statement text for integration coverage.",
    background: "Background text.",
    objectives: "Objectives text.",
    requirements: "Requirements text.",
    constraints: "Constraints text.",
    deliverables: "Deliverables text.",
    status: "draft",
  };
}

async function create(missionNumber: string) {
  const response = await createStatement(new NextRequest("http://localhost/api/admin/problem-statements", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(statementInput(missionNumber)),
  }));
  expect(response.status).toBe(201);
  return (await response.json()).id as string;
}

async function update(id: string, body: Record<string, unknown>) {
  return updateStatement(new NextRequest(`http://localhost/api/admin/problem-statements/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }), { params: Promise.resolve({ id }) });
}

describe("Problem Statements management and publication", () => {
  beforeAll(async () => {
    getAdmin.mockResolvedValue(admin);
    const db = getDb();
    await runMigrations(db);
  });

  beforeEach(async () => {
    const db = getDb();
    await db.execute("DELETE FROM problem_statement_attachments");
    await db.execute("DELETE FROM problem_statements");
  });

  afterAll(async () => {
    const db = getDb();
    await db.execute("DELETE FROM problem_statement_attachments");
    await db.execute("DELETE FROM problem_statements");
  });

  it("keeps public listing empty until an organiser publishes a statement", async () => {
    const id = await create("TEST-EMPTY");
    expect((await (await publicList()).json()).statements).toHaveLength(0);
    expect((await publicDetail(new NextRequest(`http://localhost/api/problem-statements/${id}`), { params: Promise.resolve({ id }) })).status).toBe(404);
  });

  it("requires an existing administrator for management APIs", async () => {
    getAdmin.mockResolvedValueOnce(null);
    expect((await adminList()).status).toBe(401);
    getAdmin.mockResolvedValueOnce({ ...admin, role: "volunteer" });
    expect((await adminList()).status).toBe(403);
  });

  it("edits, publishes, returns the full briefing and unpublishes it again", async () => {
    const id = await create("TEST-PUBLISH");
    const edited = { ...statementInput("TEST-PUBLISH"), title: "Edited official briefing", status: "published" };
    expect((await update(id, edited)).status).toBe(200);

    const publicRows = (await (await publicList()).json()).statements;
    expect(publicRows.map((row: { id: string }) => row.id)).toContain(id);
    const detailResponse = await publicDetail(new NextRequest(`http://localhost/api/problem-statements/${id}`), { params: Promise.resolve({ id }) });
    const detail = await detailResponse.json();
    expect(detail.statement.title).toBe("Edited official briefing");
    expect(detail.statement.problemStatement).toContain("Full official statement text");
    expect(detail.statement.objectives).toBe("Objectives text.");

    expect((await update(id, { ...edited, status: "unpublished" })).status).toBe(200);
    expect((await (await publicList()).json()).statements.map((row: { id: string }) => row.id)).not.toContain(id);
  });

  it("saves map coordinates for published missions and keeps the requested submission count at zero", async () => {
    const id = await create("TEST-MAP-LOCATION");
    const published = {
      ...statementInput("TEST-MAP-LOCATION"),
      status: "published",
      mapX: 31.5,
      mapY: 68.25,
    };
    expect((await update(id, published)).status).toBe(200);

    const publicRows = (await (await publicList()).json()).statements;
    const mapped = publicRows.find((row: { id: string }) => row.id === id);
    expect(mapped).toMatchObject({ id, mapX: 31.5, mapY: 68.25, submissionCount: 0 });

    const detailResponse = await publicDetail(new NextRequest(`http://localhost/api/problem-statements/${id}`), { params: Promise.resolve({ id }) });
    const detail = await detailResponse.json();
    expect(detail.statement).toMatchObject({ mapX: 31.5, mapY: 68.25 });
    expect(detail.submissionCount).toBe(0);

    expect((await update(id, { ...published, mapX: null, mapY: null })).status).toBe(200);
    const clearedRows = (await (await publicList()).json()).statements;
    expect(clearedRows.find((row: { id: string }) => row.id === id)).toMatchObject({ mapX: null, mapY: null });
  });

  it("rejects invalid or incomplete map coordinates", async () => {
    const outOfRange = await createStatement(new NextRequest("http://localhost/api/admin/problem-statements", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...statementInput("TEST-MAP-INVALID"), mapX: 101, mapY: 50 }),
    }));
    expect(outOfRange.status).toBe(400);

    const incomplete = await createStatement(new NextRequest("http://localhost/api/admin/problem-statements", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...statementInput("TEST-MAP-INCOMPLETE"), mapX: 25, mapY: null }),
    }));
    expect(incomplete.status).toBe(400);
  });

  it("accepts a verified PDF, exposes it only for published missions, and deletes it with the mission", async () => {
    const id = await create("TEST-ATTACHMENT");
    const form = new FormData();
    form.append("files", new File([new TextEncoder().encode("%PDF-1.4\nmission brief")], "brief.pdf", { type: "application/pdf" }));
    const upload = await uploadAttachments(new NextRequest(`http://localhost/api/admin/problem-statements/${id}/attachments`, { method: "POST", body: form }), { params: Promise.resolve({ id }) });
    expect(upload.status).toBe(201);
    const attachmentId = (await upload.json()).attachments[0].id as string;
    expect((await publicAttachment(new NextRequest("http://localhost/api/problem-statements"), { params: Promise.resolve({ id, attachmentId }) })).status).toBe(404);

    const published = { ...statementInput("TEST-ATTACHMENT"), status: "published" };
    await update(id, published);
    const download = await publicAttachment(new NextRequest("http://localhost/api/problem-statements"), { params: Promise.resolve({ id, attachmentId }) });
    expect(download.status).toBe(200);
    expect(download.headers.get("content-type")).toBe("application/pdf");
    expect(new TextDecoder().decode(await download.arrayBuffer()).startsWith("%PDF-1.4")).toBe(true);

    expect((await deleteStatement(new NextRequest(`http://localhost/api/admin/problem-statements/${id}`, { method: "DELETE" }), { params: Promise.resolve({ id }) })).status).toBe(200);
    expect((await publicDetail(new NextRequest(`http://localhost/api/problem-statements/${id}`), { params: Promise.resolve({ id }) })).status).toBe(404);
  });

  it("reorders the complete mission list and rejects incomplete reorder requests", async () => {
    const first = await create("TEST-ORDER-1");
    const second = await create("TEST-ORDER-2");
    const invalid = await reorderStatements(new NextRequest("http://localhost/api/admin/problem-statements/reorder", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderedIds: [second] }),
    }));
    expect(invalid.status).toBe(409);

    const reordered = await reorderStatements(new NextRequest("http://localhost/api/admin/problem-statements/reorder", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderedIds: [second, first] }),
    }));
    expect(reordered.status).toBe(200);
    const rows = (await (await adminList()).json()).statements;
    expect(rows.findIndex((row: { id: string }) => row.id === second)).toBeLessThan(rows.findIndex((row: { id: string }) => row.id === first));
  });
});
