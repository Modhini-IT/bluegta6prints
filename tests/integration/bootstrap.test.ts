import { describe, it, expect, beforeAll } from "vitest";
import { getDb, runMigrations } from "@/lib/db";
import { POST as bootstrapPost, GET as bootstrapGet } from "@/app/api/admin/bootstrap/route";
import { verifyPassword } from "@/lib/auth/admin";
import { NextRequest } from "next/server";

describe("First-Run Administrator Bootstrap Security", () => {
  beforeAll(async () => {
    const db = getDb();
    await runMigrations(db);
    // Ensure clean state for bootstrap test
    await db.execute("DELETE FROM admin_sessions");
    await db.execute("DELETE FROM admin_users");
  });

  it("reports isBootstrapped = false when no admin user exists", async () => {
    const res = await bootstrapGet();
    const data = await res.json();
    expect(res.status).toBe(200);
    expect(data.isBootstrapped).toBe(false);
  });

  it("rejects bootstrap when authorization token is missing or invalid", async () => {
    process.env.ADMIN_BOOTSTRAP_TOKEN = "super-secret-token-12345";

    const reqMissing = new NextRequest("http://localhost:3000/api/admin/bootstrap", {
      method: "POST",
      body: JSON.stringify({
        email: "superadmin@dsc-svce.in",
        password: "ValidPassword123#",
      }),
    });

    const resMissing = await bootstrapPost(reqMissing);
    expect(resMissing.status).toBe(401);

    const reqWrong = new NextRequest("http://localhost:3000/api/admin/bootstrap", {
      method: "POST",
      headers: { "x-bootstrap-token": "wrong-token" },
      body: JSON.stringify({
        email: "superadmin@dsc-svce.in",
        password: "ValidPassword123#",
      }),
    });

    const resWrong = await bootstrapPost(reqWrong);
    expect(resWrong.status).toBe(401);
  });

  it("rejects passwords failing complexity and minimum length", async () => {
    process.env.ADMIN_BOOTSTRAP_TOKEN = "super-secret-token-12345";

    const reqWeak = new NextRequest("http://localhost:3000/api/admin/bootstrap", {
      method: "POST",
      headers: { "x-bootstrap-token": "super-secret-token-12345" },
      body: JSON.stringify({
        email: "superadmin@dsc-svce.in",
        password: "weak", // less than 10 characters
      }),
    });

    const resWeak = await bootstrapPost(reqWeak);
    expect(resWeak.status).toBe(400);
    const dataWeak = await resWeak.json();
    expect(dataWeak.error).toContain("at least 10 characters");
  });

  it("successfully bootstraps the first-run administrator with scrypt password hash", async () => {
    process.env.ADMIN_BOOTSTRAP_TOKEN = "super-secret-token-12345";

    const reqValid = new NextRequest("http://localhost:3000/api/admin/bootstrap", {
      method: "POST",
      headers: { "x-bootstrap-token": "super-secret-token-12345" },
      body: JSON.stringify({
        email: "lead.admin@dsc-svce.in",
        name: "SVCE Lead Administrator",
        password: "StrongAdminPassword2027#",
      }),
    });

    const resValid = await bootstrapPost(reqValid);
    expect(resValid.status).toBe(200);
    const dataValid = await resValid.json();
    expect(dataValid.success).toBe(true);
    expect(dataValid.user.email).toBe("lead.admin@dsc-svce.in");
    expect(dataValid.user.role).toBe("superadmin");

    // Verify stored password hash in database
    const db = getDb();
    const userRes = await db.execute({
      sql: "SELECT password_hash, password_salt FROM admin_users WHERE email = ?",
      args: ["lead.admin@dsc-svce.in"],
    });

    expect(userRes.rows.length).toBe(1);
    const row = userRes.rows[0];
    const isPasswordValid = verifyPassword(
      "StrongAdminPassword2027#",
      String(row.password_hash),
      String(row.password_salt)
    );
    expect(isPasswordValid).toBe(true);
  });

  it("permanently prevents bootstrap reuse once an administrator exists", async () => {
    process.env.ADMIN_BOOTSTRAP_TOKEN = "super-secret-token-12345";

    // Attempt second bootstrap to hijack installation
    const reqHijack = new NextRequest("http://localhost:3000/api/admin/bootstrap", {
      method: "POST",
      headers: { "x-bootstrap-token": "super-secret-token-12345" },
      body: JSON.stringify({
        email: "hacker@evil.com",
        name: "Attacker",
        password: "AttackerPassword123#",
      }),
    });

    const resHijack = await bootstrapPost(reqHijack);
    expect(resHijack.status).toBe(403);
    const dataHijack = await resHijack.json();
    expect(dataHijack.error).toContain("cannot be reused");

    // Check GET status is now true
    const resGet = await bootstrapGet();
    const dataGet = await resGet.json();
    expect(dataGet.isBootstrapped).toBe(true);
  });

  it("prevents concurrent race conditions from creating multiple superadmins during first-run bootstrap", async () => {
    const db = getDb();
    // Reset database to unbootstrapped state
    await db.execute("DELETE FROM admin_sessions");
    await db.execute("DELETE FROM admin_users");

    process.env.ADMIN_BOOTSTRAP_TOKEN = "super-secret-token-12345";

    const req1 = new NextRequest("http://localhost:3000/api/admin/bootstrap", {
      method: "POST",
      headers: { "x-bootstrap-token": "super-secret-token-12345" },
      body: JSON.stringify({
        email: "concurrent1@dsc-svce.in",
        name: "Admin One",
        password: "StrongAdminPassword2027#",
      }),
    });

    const req2 = new NextRequest("http://localhost:3000/api/admin/bootstrap", {
      method: "POST",
      headers: { "x-bootstrap-token": "super-secret-token-12345" },
      body: JSON.stringify({
        email: "concurrent2@dsc-svce.in",
        name: "Admin Two",
        password: "StrongAdminPassword2027#",
      }),
    });

    // Fire both requests concurrently
    const [res1, res2] = await Promise.all([bootstrapPost(req1), bootstrapPost(req2)]);

    const statuses = [res1.status, res2.status].sort();
    // Exactly one must succeed (200) and the other must be rejected (403)
    expect(statuses).toEqual([200, 403]);

    // Database must strictly contain exactly 1 admin user
    const countRes = await db.execute("SELECT COUNT(*) as count FROM admin_users");
    expect(Number(countRes.rows[0].count)).toBe(1);
  });
});
