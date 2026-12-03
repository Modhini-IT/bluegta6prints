import { createClient } from "@libsql/client";
import crypto from "node:crypto";
import dotenv from "dotenv";

dotenv.config();

const dbUrl = process.env.DATABASE_URL || "file:data/dsc_events.db";
const authToken = process.env.DATABASE_AUTH_TOKEN || undefined;

const db = createClient({
  url: dbUrl,
  authToken,
});

function hashPassword(password, salt) {
  return crypto.scryptSync(password, salt, 64).toString("hex");
}

function validatePasswordStrength(password) {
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

async function main() {
  console.log("[bootstrap] Checking administrator setup status...");

  // 1. Verify that no admin user exists
  const existingCountRes = await db.execute("SELECT COUNT(*) as count FROM admin_users");
  const count = Number(existingCountRes.rows[0].count);

  if (count > 0) {
    console.error(
      `[bootstrap] FATAL: Installation is already bootstrapped with ${count} existing administrator user(s).`
    );
    console.error(
      "[bootstrap] Security constraint violation: First-run administrator bootstrap cannot be reused to claim an existing installation."
    );
    process.exit(1);
  }

  // 2. Read arguments or environment variables
  const email = process.argv[2] || process.env.ADMIN_BOOTSTRAP_EMAIL;
  const password = process.argv[3] || process.env.ADMIN_BOOTSTRAP_PASSWORD;
  const name = process.argv[4] || process.env.ADMIN_BOOTSTRAP_NAME || "DSC Lead Administrator";

  if (!email || !password) {
    console.error("[bootstrap] Usage: node scripts/bootstrap-admin.mjs <email> <password> [name]");
    console.error("  Or provide ADMIN_BOOTSTRAP_EMAIL and ADMIN_BOOTSTRAP_PASSWORD environment variables.");
    process.exit(1);
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    console.error("[bootstrap] Error: Invalid email format provided.");
    process.exit(1);
  }

  const passwordError = validatePasswordStrength(password);
  if (passwordError) {
    console.error(`[bootstrap] Error: ${passwordError}`);
    process.exit(1);
  }

  // 3. Cryptographic salt and scrypt hash
  const salt = crypto.randomBytes(16).toString("hex");
  const passwordHash = hashPassword(password, salt);
  const adminId = "usr_" + crypto.randomBytes(8).toString("hex");
  const now = new Date().toISOString();

  const insertRes = await db.execute({
    sql: `INSERT INTO admin_users (id, email, name, password_hash, password_salt, role, is_active, created_at)
          SELECT ?, ?, ?, ?, ?, 'superadmin', 1, ?
          WHERE NOT EXISTS (SELECT 1 FROM admin_users)`,
    args: [adminId, email.trim().toLowerCase(), name.trim(), passwordHash, salt, now],
  });

  if (insertRes.rowsAffected === 0) {
    console.error("[bootstrap] Error: Installation already bootstrapped by a concurrent process.");
    process.exit(1);
  }

  console.log(`[bootstrap] SUCCESS: Superadmin account successfully bootstrapped.`);
  console.log(`[bootstrap] Administrator Email: ${email.trim().toLowerCase()}`);
  console.log(`[bootstrap] Administrator ID: ${adminId}`);
  console.log(`[bootstrap] Bootstrap endpoint and CLI script are now permanently locked.`);
}

main().catch((err) => {
  console.error("[bootstrap] Execution failed:", err);
  process.exit(1);
});
