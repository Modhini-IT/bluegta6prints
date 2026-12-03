import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { verifyPassword, createAdminSession } from "@/lib/auth/admin";
import { checkRateLimitAsync, getClientIp } from "@/lib/security/rate-limit";

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rateCheck = await checkRateLimitAsync(`login_${ip}`, 5, 15 * 60 * 1000);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        { error: "Too many login attempts. Please try again in 15 minutes." },
        { status: 429 }
      );
    }

    const { email, password } = await req.json();

    if (!email || !password) {
      return NextResponse.json({ error: "Email and password are required" }, { status: 400 });
    }

    const db = getDb();
    const res = await db.execute({
      sql: "SELECT id, email, name, role, password_hash, password_salt, is_active FROM admin_users WHERE LOWER(email) = ?",
      args: [email.trim().toLowerCase()],
    });

    if (res.rows.length === 0) {
      return NextResponse.json({ error: "Invalid email or password" }, { status: 401 });
    }

    const user = res.rows[0];

    if (Number(user.is_active) !== 1) {
      return NextResponse.json({ error: "Account is disabled. Contact superadmin." }, { status: 403 });
    }

    const valid = verifyPassword(password, String(user.password_hash), String(user.password_salt));
    if (!valid) {
      return NextResponse.json({ error: "Invalid email or password" }, { status: 401 });
    }

    const userAgent = req.headers.get("user-agent") || undefined;

    const sessionToken = await createAdminSession(String(user.id), ip, userAgent);

    // Update last login
    await db.execute({
      sql: "UPDATE admin_users SET last_login_at = ? WHERE id = ?",
      args: [new Date().toISOString(), String(user.id)],
    });

    const response = NextResponse.json({
      success: true,
      user: {
        id: String(user.id),
        email: String(user.email),
        name: String(user.name),
        role: String(user.role),
      },
    });

    // Set secure HTTP-only cookie
    response.cookies.set("dsc_admin_token", sessionToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 24 * 3600,
      path: "/",
    });

    return response;
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Internal server error" }, { status: 500 });
  }
}
