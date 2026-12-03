import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
const mocks = vi.hoisted(() => ({ auth: vi.fn(), db: vi.fn() }));
vi.mock("@/lib/auth/admin", () => ({ getAuthenticatedAdmin: mocks.auth }));
vi.mock("@/lib/db", () => ({ getDb: mocks.db }));
vi.mock("@/lib/email/queue", () => ({ getEmailQuotaStatus: vi.fn(), processEmailQueue: vi.fn() }));
import { GET as stats } from "@/app/api/admin/stats/route";
import { GET as registrations } from "@/app/api/admin/registrations/route";
import { GET as emailQueue } from "@/app/api/admin/email-queue/route";
describe.each([["stats", stats], ["registrations", registrations], ["email queue", emailQueue]] as const)("%s server access", (_name, handler) => {
  beforeEach(() => { vi.clearAllMocks(); mocks.db.mockImplementation(() => { throw new Error("database boundary"); }); });
  it.each([[null, 401], ["volunteer", 403], ["unknown", 403]] as const)("rejects role %s before accessing data", async (role, status) => {
    mocks.auth.mockResolvedValue(role ? { id: "test-role", role } : null);
    const response = await handler(new NextRequest("http://localhost/api/admin/test"));
    expect(response.status).toBe(status);
    expect(mocks.db).not.toHaveBeenCalled();
  });
  it.each(["admin", "superadmin"])("allows %s to reach the data layer", async role => {
    mocks.auth.mockResolvedValue({ id: "test-role", role });
    await expect(handler(new NextRequest("http://localhost/api/admin/test"))).rejects.toThrow("database boundary");
    expect(mocks.db).toHaveBeenCalledOnce();
  });
});