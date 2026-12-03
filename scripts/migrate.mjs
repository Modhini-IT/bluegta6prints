import { createClient } from "@libsql/client";
import fs from "node:fs";
import path from "node:path";
import dotenv from "dotenv";

dotenv.config();

const dbUrl = process.env.DATABASE_URL || "file:data/dsc_events.db";
const authToken = process.env.DATABASE_AUTH_TOKEN || undefined;

if (dbUrl.startsWith("file:")) {
  const rawPath = dbUrl.replace("file:", "");
  const absolutePath = path.isAbsolute(rawPath)
    ? rawPath
    : path.join(process.cwd(), rawPath);
  const dir = path.dirname(absolutePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

const db = createClient({
  url: dbUrl,
  authToken,
});

async function main() {
  console.log(`[migrate] Connecting to database: ${dbUrl}`);

  await db.execute(`
    CREATE TABLE IF NOT EXISTS _schema_migrations (
      version TEXT PRIMARY KEY,
      applied_at TEXT NOT NULL
    );
  `);

  const migrationsDir = path.join(process.cwd(), "migrations");
  const files = fs
    .readdirSync(migrationsDir)
    .filter((file) => file.endsWith(".sql"))
    .sort();

  for (const file of files) {
    const res = await db.execute({
      sql: "SELECT version FROM _schema_migrations WHERE version = ?",
      args: [file],
    });

    if (res.rows.length === 0) {
      console.log(`[migrate] Applying migration: ${file}`);
      const sqlContent = fs.readFileSync(path.join(migrationsDir, file), "utf-8");
      
      const statements = sqlContent
        .split(";")
        .map((s) => s.trim())
        .filter((s) => s.length > 0);

      for (const statement of statements) {
        await db.execute(statement);
      }

      await db.execute({
        sql: "INSERT INTO _schema_migrations (version, applied_at) VALUES (?, ?)",
        args: [file, new Date().toISOString()],
      });

      console.log(`[migrate] Applied ${file} successfully.`);
    } else {
      console.log(`[migrate] Skipping ${file} (already applied).`);
    }
  }

  console.log("[migrate] All migrations applied successfully.");
}

main().catch((err) => {
  console.error("[migrate] Migration failed:", err);
  process.exit(1);
});
