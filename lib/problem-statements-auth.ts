import { NextResponse } from "next/server";
import { getAuthenticatedAdmin, type AdminUser } from "@/lib/auth/admin";

export async function requireProblemStatementAdmin(): Promise<
  { admin: AdminUser; error?: never } | { admin?: never; error: NextResponse }
> {
  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    return { error: NextResponse.json({ error: "Authentication required." }, { status: 401 }) };
  }
  if (admin.role !== "superadmin" && admin.role !== "admin") {
    return { error: NextResponse.json({ error: "Administrator role required." }, { status: 403 }) };
  }
  return { admin };
}

export async function writeProblemStatementAudit(
  userId: string,
  action: string,
  entityId: string,
  details: Record<string, unknown> = {}
) {
  const { getDb } = await import("@/lib/db");
  const { randomUUID } = await import("node:crypto");
  await getDb().execute({
    sql: `INSERT INTO audit_logs (id, user_id, action, entity_type, entity_id, details_json, created_at)
          VALUES (?, ?, ?, 'problem_statement', ?, ?, ?)`,
    args: [`aud_${randomUUID()}`, userId, action, entityId, JSON.stringify(details), new Date().toISOString()],
  });
}
