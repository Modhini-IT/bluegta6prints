import { describe, it, expect } from "vitest";
import { sanitizeCsvCell } from "@/lib/auth/admin";

describe("CSV Sanitizer (Formula Injection Protection)", () => {
  it("neutralizes formula command injection starting with =", () => {
    const malicious = "=1+2";
    const sanitized = sanitizeCsvCell(malicious);
    expect(sanitized).toBe("'=1+2");
  });

  it("neutralizes cmd execution formulas", () => {
    const malicious = "=cmd|' /C calc'!A0";
    const sanitized = sanitizeCsvCell(malicious);
    expect(sanitized).toBe("'=cmd|' /C calc'!A0");
  });

  it("neutralizes +, -, @ prefixes", () => {
    expect(sanitizeCsvCell("+100")).toBe("'+100");
    expect(sanitizeCsvCell("-50")).toBe("'-50");
    expect(sanitizeCsvCell("@SUM(A1:A10)")).toBe("'@SUM(A1:A10)");
  });

  it("neutralizes values with leading whitespace (spaces, tabs, newlines, carriage returns)", () => {
    expect(sanitizeCsvCell("   =1+1")).toBe("'   =1+1");
    // Tab and newline wrap in quotes because they are delimiters/newlines
    expect(sanitizeCsvCell("\t=cmd|' /C calc'!A0")).toContain("'");
    expect(sanitizeCsvCell("\r=2+2")).toContain("'");
    expect(sanitizeCsvCell("\n=SUM(A1:A10)")).toContain("'");
  });

  it("neutralizes values with ASCII control characters and null bytes", () => {
    // Null byte stripped
    expect(sanitizeCsvCell("\0=1+1")).toBe("'=1+1");

    // ASCII control characters 0x01 through 0x1F preceding formula triggers
    const s1 = sanitizeCsvCell("\x01=cmd|' /C calc'!A0");
    expect(s1.startsWith("'")).toBe(true);

    const s2 = sanitizeCsvCell("\x1f@SUM(A1:A10)");
    expect(s2.startsWith("'")).toBe(true);

    const s3 = sanitizeCsvCell("\x1b|calc");
    expect(s3.startsWith("'")).toBe(true);

    const s4 = sanitizeCsvCell("\x02+1234");
    expect(s4.startsWith("'")).toBe(true);
  });

  it("neutralizes pipe and percent triggers", () => {
    expect(sanitizeCsvCell("|' /C calc'!A0")).toBe("'|' /C calc'!A0");
    expect(sanitizeCsvCell("%2+2")).toBe("'%2+2");
  });

  it("escapes quotes and wraps in double quotes if commas, semicolons, or newlines exist", () => {
    const input = 'Hello, "World"';
    const sanitized = sanitizeCsvCell(input);
    expect(sanitized).toBe('"Hello, ""World"""');

    const semicolonInput = "Item 1; Item 2";
    expect(sanitizeCsvCell(semicolonInput)).toBe('"Item 1; Item 2"');
  });

  it("handles empty or null values gracefully", () => {
    expect(sanitizeCsvCell(null)).toBe("");
    expect(sanitizeCsvCell(undefined)).toBe("");
  });
});
