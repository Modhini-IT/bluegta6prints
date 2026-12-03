import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { sendEmail, getBrevoSmtpTransporter } from "@/lib/email/transporters";

describe("Email Transporters & Provider Fallbacks", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it("sends successfully via mock provider when EMAIL_TRANSPORT is mock", async () => {
    process.env.EMAIL_TRANSPORT = "mock";
    const res = await sendEmail({
      to: "recipient@test.com",
      subject: "Mock Test Subject",
      html: "<p>Mock message</p>",
    });

    expect(res.success).toBe(true);
    expect(res.provider).toBe("mock");
    expect(res.messageId).toBeDefined();
  });

  it("returns error when brevo_api is used without any API key", async () => {
    process.env.EMAIL_TRANSPORT = "brevo_api";
    delete process.env.BREVO_API_KEY;
    delete process.env.BREVO_SMTP_KEY;

    const res = await sendEmail({
      to: "recipient@test.com",
      subject: "API Fail Test",
      html: "<p>Should fail without key</p>",
    });

    expect(res.success).toBe(false);
    expect(res.provider).toBe("brevo_api");
    expect(res.error).toContain("Missing BREVO_API_KEY");
  });

  it("configures SMTP transporter options with proper Brevo settings", () => {
    process.env.BREVO_SMTP_HOST = "smtp-relay.brevo.com";
    process.env.BREVO_SMTP_PORT = "587";
    process.env.BREVO_SMTP_USER = "bfa4d1001@smtp-brevo.com";
    process.env.BREVO_SMTP_KEY = "dummy-key";

    const transporter = getBrevoSmtpTransporter();
    expect(transporter).toBeDefined();
    // Port 587 uses STARTTLS (secure = false)
    expect((transporter.options as any).port).toBe(587);
    expect((transporter.options as any).secure).toBe(false);
    expect((transporter.options as any).host).toBe("smtp-relay.brevo.com");
  });
});
