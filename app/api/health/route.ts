import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function GET() {
  try {
    const db = getDb();
    await db.execute("SELECT 1 as ping");

    return NextResponse.json({
      status: "healthy",
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.floor(process.uptime()),
      database: "connected",
      emailTransport: process.env.EMAIL_TRANSPORT || "smtp",
      version: "1.0.0",
    });
  } catch (err: any) {
    return NextResponse.json(
      {
        status: "unhealthy",
        timestamp: new Date().toISOString(),
        error: "Database connectivity check failed",
      },
      { status: 503 }
    );
  }
}
