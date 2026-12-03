import { describe, it, expect, beforeAll } from "vitest";
import { registerParticipant, lookupRegistration } from "@/lib/registrations/service";
import { GET as lookupApiGet } from "@/app/api/lookup/route";
import { getDb, runMigrations } from "@/lib/db";
import { NextRequest } from "next/server";
import crypto from "node:crypto";

describe("Registration Engine & Lookup Privacy", () => {
  const testEventId = "test-event-" + crypto.randomBytes(4).toString("hex");
  let registeredId = "";
  const registeredEmail = "alice.privacy@test.com";

  beforeAll(async () => {
    process.env.EMAIL_TRANSPORT = "mock";
    const db = getDb();
    await runMigrations(db);

    const now = new Date().toISOString();
    // Insert a test event with capacity = 2
    await db.execute({
      sql: `INSERT OR REPLACE INTO events 
            (id, title, slug, number, description, detailed_description, category, status, venue, academic_year, event_date, capacity, is_published, created_at, updated_at)
            VALUES (?, ?, ?, '99', 'Test Desc', 'Test Details', 'Hackathon', 'coming', 'Campus', '2026-27', 'Tomorrow', 2, 1, ?, ?)`,
      args: [testEventId, "Privacy Sprint", testEventId, now, now],
    });
  });

  it("successfully registers a new participant and generates non-guessable ID", async () => {
    const res = await registerParticipant({
      eventId: testEventId,
      fullName: "Alice Privacy",
      email: registeredEmail,
      college: "SVCE",
      department: "CSE",
      yearOfStudy: "3rd Year",
      phone: "+91 9123456789",
    });

    expect(res.success).toBe(true);
    expect(res.registrationId).toBeDefined();
    expect(res.checkInCode).toMatch(/^CHK-/);
    registeredId = res.registrationId!;

    // Verify lookup works with both ID and email
    const lookup = await lookupRegistration(registeredId, registeredEmail);
    expect(lookup).not.toBeNull();
    expect(lookup?.fullName).toBe("Alice Privacy");
    expect(lookup?.event.title).toBe("Privacy Sprint");
  });

  it("prevents duplicate registration for the same email and event", async () => {
    const res = await registerParticipant({
      eventId: testEventId,
      fullName: "Alice Privacy Duplicate",
      email: registeredEmail,
      college: "SVCE",
      department: "CSE",
      yearOfStudy: "3rd Year",
    });

    expect(res.success).toBe(false);
    expect(res.error).toContain("already registered");
  });

  it("enforces capacity limit when full", async () => {
    // Register second participant (capacity is 2)
    const res2 = await registerParticipant({
      eventId: testEventId,
      fullName: "Bob Builder",
      email: "bob.capacity@test.com",
      college: "SVCE",
      department: "IT",
      yearOfStudy: "2nd Year",
    });
    expect(res2.success).toBe(true);

    // Attempt third registration (capacity exceeded)
    const res3 = await registerParticipant({
      eventId: testEventId,
      fullName: "Charlie Overflow",
      email: "charlie.overflow@test.com",
      college: "SVCE",
      department: "AIDS",
      yearOfStudy: "1st Year",
    });

    expect(res3.success).toBe(false);
    expect(res3.error).toContain("maximum capacity");
  });

  it("strictly prevents participant lookup from returning details based solely on an email address", async () => {
    // 1. Query with only email (no registration ID)
    const reqEmailOnly = new NextRequest(`http://localhost:3000/api/lookup?email=${encodeURIComponent(registeredEmail)}`);
    const resEmailOnly = await lookupApiGet(reqEmailOnly);
    expect(resEmailOnly.status).toBe(400);
    const dataEmailOnly = await resEmailOnly.json();
    expect(dataEmailOnly.error).toContain("Both Registration ID and Email are required");

    // 2. Query with only ID (no email)
    const reqIdOnly = new NextRequest(`http://localhost:3000/api/lookup?id=${encodeURIComponent(registeredId)}`);
    const resIdOnly = await lookupApiGet(reqIdOnly);
    expect(resIdOnly.status).toBe(400);

    // 3. Query with valid ID but wrong email
    const reqWrongEmail = new NextRequest(
      `http://localhost:3000/api/lookup?id=${encodeURIComponent(registeredId)}&email=attacker@evil.com`
    );
    const resWrongEmail = await lookupApiGet(reqWrongEmail);
    expect(resWrongEmail.status).toBe(404);

    // 4. Query with matching ID and matching email
    const reqValid = new NextRequest(
      `http://localhost:3000/api/lookup?id=${encodeURIComponent(registeredId)}&email=${encodeURIComponent(registeredEmail)}`
    );
    const resValid = await lookupApiGet(reqValid);
    expect(resValid.status).toBe(200);
    const dataValid = await resValid.json();
    expect(dataValid.registration.fullName).toBe("Alice Privacy");
    expect(dataValid.registration.email).toBe(registeredEmail);
  });
});
