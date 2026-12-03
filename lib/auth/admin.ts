import { getDb } from "@/lib/db";
import crypto from "node:crypto";
import { cookies } from "next/headers";

export interface AdminUser {
  id: string;
  email: string;
  name: string;
  role: "superadmin" | "admin" | "volunteer";
}

const SESSION_COOKIE_NAME = "dsc_admin_token";
const SESSION_DURATION_HOURS = 24;

/**
 * Derives a cryptographic scrypt hash of a password using a 16-byte salt.
 * Native scrypt requires no external binary modules and protects against GPU-accelerated cracking.
 */
export function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString("hex");
}

/**
 * Validates a password attempt against stored scrypt hash and salt in constant time.
 * Uses timingSafeEqual to eliminate side-channel timing attack vectors.
 */
export function verifyPassword(password: string, hash: string, salt: string): boolean {
  const computed = crypto.scryptSync(password, salt, 64);
  const existing = Buffer.from(hash, "hex");
  if (computed.length !== existing.length) return false;
  return crypto.timingSafeEqual(computed, existing);
}

/**
 * Creates an admin session, saves token hash in the database, and returns the raw session token.
 */
export async function createAdminSession(
  userId: string,
  ipAddress?: string,
  userAgent?: string
): Promise<string> {
  const db = getDb();
  const token = crypto.randomBytes(32).toString("hex");
  const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
  const sessionId = "ses_" + crypto.randomBytes(8).toString("hex");

  const expiresAt = new Date(Date.now() + SESSION_DURATION_HOURS * 3600 * 1000).toISOString();
  const now = new Date().toISOString();

  await db.execute({
    sql: `INSERT INTO admin_sessions (id, user_id, token_hash, expires_at, ip_address, user_agent, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?)`,
    args: [sessionId, userId, tokenHash, expiresAt, ipAddress || null, userAgent || null, now],
  });

  return token;
}

/**
 * Validates the session token from cookies (or provided token) and returns the authenticated admin user.
 */
export async function getAuthenticatedAdmin(customToken?: string): Promise<AdminUser | null> {
  let token = customToken;
  if (!token) {
    try {
      const cookieStore = await cookies();
      const tokenCookie = cookieStore.get(SESSION_COOKIE_NAME);
      token = tokenCookie?.value;
    } catch {
      // Outside Next.js request scope (e.g. testing)
      token = undefined;
    }
  }

  if (!token) {
    return null;
  }

  const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
  const now = new Date().toISOString();

  const db = getDb();
  const res = await db.execute({
    sql: `SELECT u.id, u.email, u.name, u.role, u.is_active, s.expires_at
          FROM admin_sessions s
          JOIN admin_users u ON s.user_id = u.id
          WHERE s.token_hash = ? AND s.expires_at > ? AND u.is_active = 1`,
    args: [tokenHash, now],
  });

  if (res.rows.length === 0) {
    return null;
  }

  const row = res.rows[0];
  return {
    id: String(row.id),
    email: String(row.email),
    name: String(row.name),
    role: row.role as AdminUser["role"],
  };
}

/**
 * Logs out the current admin session by deleting it from the database.
 */
export async function destroyAdminSession(): Promise<void> {
  try {
    const cookieStore = await cookies();
    const tokenCookie = cookieStore.get(SESSION_COOKIE_NAME);
    if (tokenCookie?.value) {
      const tokenHash = crypto.createHash("sha256").update(tokenCookie.value).digest("hex");
      const db = getDb();
      await db.execute({
        sql: "DELETE FROM admin_sessions WHERE token_hash = ?",
        args: [tokenHash],
      });
      cookieStore.delete(SESSION_COOKIE_NAME);
    }
  } catch {
    // Outside request context
  }
}

/**
 * Invalidates all active sessions for a given user ID (e.g. on password change or security revocation).
 */
export async function invalidateAllUserSessions(userId: string): Promise<void> {
  const db = getDb();
  await db.execute({
    sql: "DELETE FROM admin_sessions WHERE user_id = ?",
    args: [userId],
  });
}

/**
 * Sanitizes CSV cell values to prevent CSV Formula Injection.
 * Handles leading whitespace, tabs, carriage returns, newlines, null bytes,
 * and ASCII control characters (0x00-0x1F, 0x7F) before formula triggers (=, +, -, @, |, %).
 * Prepends an apostrophe to force spreadsheet engines to treat the field as literal text.
 */
export function sanitizeCsvCell(value: any): string {
  if (value === null || value === undefined) return "";
  let str = String(value);

  // Strip dangerous null bytes that can truncate or manipulate string parsers
  str = str.replace(/\0/g, "");

  // Detect if after stripping any leading whitespace or control characters,
  // the string begins with a formula trigger (=, +, -, @, |, %)
  const strippedOfControls = str.replace(/^[\s\x00-\x1f\x7f]+/, "");
  if (
    /^[=+\-@|%]/.test(strippedOfControls) ||
    /^[\t\r\n=+\-@|%]/.test(str)
  ) {
    str = `'${str}`;
  }

  // Escape quotes and wrap in double quotes if commas, semicolons, newlines, carriage returns or quotes exist
  if (str.includes('"') || str.includes(",") || str.includes(";") || str.includes("\n") || str.includes("\r")) {
    str = `"${str.replace(/"/g, '""')}"`;
  }

  return str;
}

