import { describe, it, expect } from "vitest";
import { generateRegistrationId, generateCheckInCode } from "@/lib/registrations/service";

describe("Registration ID and Token Generation", () => {
  it("generates unique alphanumeric IDs with event slug prefix", () => {
    const id1 = generateRegistrationId("blueprints-27");
    const id2 = generateRegistrationId("blueprints-27");

    expect(id1).toMatch(/^BLUE-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}$/);
    expect(id2).toMatch(/^BLUE-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}$/);
    expect(id1).not.toBe(id2);
  });

  it("handles short or empty event slugs safely", () => {
    const id = generateRegistrationId("");
    expect(id).toMatch(/^REG-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}$/);
  });

  it("generates opaque uppercase check-in tokens", () => {
    const code1 = generateCheckInCode();
    const code2 = generateCheckInCode();

    expect(code1).toMatch(/^CHK-[A-F0-9]{12}$/);
    expect(code2).toMatch(/^CHK-[A-F0-9]{12}$/);
    expect(code1).not.toBe(code2);
  });
});
