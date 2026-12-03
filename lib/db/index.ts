import { createClient, type Client } from "@libsql/client";
import path from "node:path";
import fs from "node:fs";

let dbInstance: Client | null = null;

/**
 * Returns the singleton libSQL client instance.
 * Automatically resolves local directory paths if using file: protocol.
 */
export function getDb(): Client {
  if (dbInstance) {
    return dbInstance;
  }

  const dbUrl = process.env.DATABASE_URL || "file:data/dsc_events.db";
  const authToken = process.env.DATABASE_AUTH_TOKEN || undefined;

  // Prevent production serverless deployments from silently falling back to an ephemeral local file database
  const isServerlessProd =
    process.env.NODE_ENV === "production" &&
    (process.env.VERCEL === "1" ||
      process.env.CF_PAGES === "1" ||
      process.env.AWS_LAMBDA_FUNCTION_NAME !== undefined ||
      process.env.NETLIFY === "true");

  if (isServerlessProd && (!process.env.DATABASE_URL || process.env.DATABASE_URL.startsWith("file:"))) {
    throw new Error(
      "[Database Configuration Error] Production serverless deployments require DATABASE_URL to be set to a remote libSQL/Turso database (e.g. libsql://... or https://...). Ephemeral local file storage is strictly prohibited."
    );
  }

  // Ensure data directory exists for local file-based database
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

  dbInstance = createClient({
    url: dbUrl,
    authToken,
  });

  // Enable WAL mode and busy_timeout for concurrent SQLite operations
  if (dbUrl.startsWith("file:")) {
    dbInstance.execute("PRAGMA journal_mode = WAL;").catch(() => {});
    dbInstance.execute("PRAGMA busy_timeout = 5000;").catch(() => {});
    dbInstance.execute("PRAGMA foreign_keys = ON;").catch(() => {});
  }

  return dbInstance;
}

/**
 * Runs all pending SQL migrations against the database.
 */
export async function runMigrations(client?: Client): Promise<{ executed: string[] }> {
  const db = client || getDb();

  // Create schema migrations table if not exists
  await db.execute(`
    CREATE TABLE IF NOT EXISTS _schema_migrations (
      version TEXT PRIMARY KEY,
      applied_at TEXT NOT NULL
    );
  `);

  const migrationsDir = path.join(process.cwd(), "migrations");
  if (!fs.existsSync(migrationsDir)) {
    return { executed: [] };
  }

  const files = fs
    .readdirSync(migrationsDir)
    .filter((file) => file.endsWith(".sql"))
    .sort();

  const executed: string[] = [];

  for (const file of files) {
    const res = await db.execute({
      sql: "SELECT version FROM _schema_migrations WHERE version = ?",
      args: [file],
    });

    if (res.rows.length === 0) {
      const sqlContent = fs.readFileSync(path.join(migrationsDir, file), "utf-8");
      
      // Execute migration script
      // libSQL client supports multiple statements in batch or splitting by semicolon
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

      executed.push(file);
    }
  }

  return { executed };
}
