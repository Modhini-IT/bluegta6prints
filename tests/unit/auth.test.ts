import { describe, it, expect } from "vitest";
import { hashPassword, verifyPassword } from "@/lib/auth/admin";
import crypto from "node:crypto";

describe("Admin Authentication Cryptography", () => {
  it("hashes password with salt using scrypt", () => {
    const salt = crypto.randomBytes(16).toString("hex");
    const password = "SuperSecretPassword123!";
    const hash = hashPassword(password, salt);

    expect(hash).toBeDefined();
    expect(hash.length).toBe(128); // 64 bytes in hex
  });

  it("verifies matching password correctly", () => {
    const salt = crypto.randomBytes(16).toString("hex");
    const password = "CorrectPassword";
    const hash = hashPassword(password, salt);

    expect(verifyPassword("CorrectPassword", hash, salt)).toBe(true);
    expect(verifyPassword("WrongPassword", hash, salt)).toBe(false);
  });

  it("rejects invalid hash length safely", () => {
    const salt = "salt123";
    expect(verifyPassword("password", "short", salt)).toBe(false);
  });
});
