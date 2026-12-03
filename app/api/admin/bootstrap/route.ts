import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { hashPassword } from "@/lib/auth/admin";
import crypto from "node:crypto";

function validatePasswordStrength(password: string): string | null {
  if (!password || password.length < 10) {
    return "Password must be at least 10 characters in length.";
  }
  if (!/[A-Z]/.test(password)) {
    return "Password must contain at least one uppercase letter.";
  }
  if (!/[a-z]/.test(password)) {
    return "Password must contain at least one lowercase letter.";
  }
  if (!/[0-9!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(password)) {
    return "Password must contain at least one digit or special character.";
  }
  return null;
}

/**
 * Checks whether the platform has already been bootstrapped with an administrator.
 */
export async function GET() {
  const db = getDb();
  const res = await db.execute("SELECT COUNT(*) as count FROM admin_users");
  const count = Number(res.rows[0].count);

  return NextResponse.json({
    isBootstrapped: count > 0,
  });
}

/**
 * Secure First-Run Administrator Bootstrap Endpoint.
 * Can ONLY be executed once when zero administrators exist in the database.
 * Requires verification of the server-side ADMIN_BOOTSTRAP_TOKEN or ADMIN_SECRET_KEY.
 */
export async function POST(req: NextRequest) {
  const db = getDb();

  // 1. Permanently reject if already bootstrapped
  const res = await db.execute("SELECT COUNT(*) as count FROM admin_users");
  const count = Number(res.rows[0].count);

  if (count > 0) {
    return NextResponse.json(
      {
        error:
          "Installation already bootstrapped. First-run administrator bootstrap cannot be reused to claim an existing installation.",
      },
      { status: 403 }
    );
  }

  // 2. Validate server-side bootstrap token
  const expectedToken = process.env.ADMIN_BOOTSTRAP_TOKEN || process.env.ADMIN_SECRET_KEY;
  if (!expectedToken) {
    return NextResponse.json(
      {
        error:
          "Server configuration error: ADMIN_BOOTSTRAP_TOKEN or ADMIN_SECRET_KEY must be configured in environment variables to authorize bootstrap.",
      },
      { status: 500 }
    );
  }

  const authHeader = req.headers.get("authorization");
  const customHeader = req.headers.get("x-bootstrap-token");
  const body = await req.json().catch(() => ({}));

  let providedToken = customHeader || body.bootstrapToken;
  if (!providedToken && authHeader && authHeader.startsWith("Bearer ")) {
    providedToken = authHeader.slice(7).trim();
  }

  if (!providedToken) {
    return NextResponse.json(
      { error: "Missing bootstrap authorization token." },
      { status: 401 }
    );
  }

  // Constant-time comparison
  const expectedBuf = Buffer.from(expectedToken);
  const providedBuf = Buffer.from(providedToken);
  if (
    expectedBuf.length !== providedBuf.length ||
    !crypto.timingSafeEqual(expectedBuf, providedBuf)
  ) {
    return NextResponse.json(
      { error: "Invalid bootstrap authorization token." },
      { status: 401 }
    );
  }

  // 3. Validate user credentials
  const email = (body.email || "").trim().toLowerCase();
  const password = body.password;
  const name = (body.name || "DSC Lead Administrator").trim();

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!email || !emailRegex.test(email)) {
    return NextResponse.json(
      { error: "Please enter a valid administrator email address." },
      { status: 400 }
    );
  }

  const passwordError = validatePasswordStrength(password);
  if (passwordError) {
    return NextResponse.json({ error: passwordError }, { status: 400 });
  }

  // 4. Generate cryptographically salted scrypt hash
  const salt = crypto.randomBytes(16).toString("hex");
  const passwordHash = hashPassword(password, salt);
  const adminId = "usr_" + crypto.randomBytes(8).toString("hex");
  const now = new Date().toISOString();

  try {
    const insertRes = await db.execute({
      sql: `INSERT INTO admin_users (id, email, name, password_hash, password_salt, role, is_active, created_at)
            SELECT ?, ?, ?, ?, ?, 'superadmin', 1, ?
            WHERE NOT EXISTS (SELECT 1 FROM admin_users)`,
      args: [adminId, email, name, passwordHash, salt, now],
    });

    if (insertRes.rowsAffected === 0) {
      return NextResponse.json(
        {
          error:
            "Installation already bootstrapped. First-run administrator bootstrap cannot be reused to claim an existing installation.",
        },
        { status: 403 }
      );
    }
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Failed to bootstrap administrator account." },
      { status: 500 }
    );
  }

  return NextResponse.json({
    success: true,
    message: "Administrator account successfully bootstrapped. Bootstrap endpoint is now permanently locked.",
    user: {
      id: adminId,
      email,
      name,
      role: "superadmin",
    },
  });
}
