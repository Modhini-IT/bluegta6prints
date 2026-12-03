import nodemailer from "nodemailer";

export interface SendMailOptions {
  to: string;
  subject: string;
  html: string;
  text?: string;
  fromName?: string;
  fromEmail?: string;
  replyTo?: string;
}

export interface EmailSendResult {
  success: boolean;
  messageId?: string;
  error?: string;
  provider: "smtp" | "brevo_api" | "mock";
}

/**
 * Creates and returns the Nodemailer transporter configured for Brevo SMTP.
 */
export function getBrevoSmtpTransporter() {
  const host = process.env.BREVO_SMTP_HOST || "smtp-relay.brevo.com";
  const port = parseInt(process.env.BREVO_SMTP_PORT || "587", 10);
  const user = process.env.BREVO_SMTP_USER || "bfa4d1001@smtp-brevo.com";
  const pass = process.env.BREVO_SMTP_KEY || "";

  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465, // true for 465, false for 587
    auth: {
      user,
      pass,
    },
    tls: {
      rejectUnauthorized: true,
    },
  });
}

/**
 * Brevo HTTPS REST API v3 send implementation.
 * Used if SMTP port 587 is blocked by firewall or runtime sandbox.
 */
export async function sendViaBrevoApi(options: SendMailOptions): Promise<EmailSendResult> {
  const apiKey = process.env.BREVO_API_KEY;
  if (!apiKey) {
    // If user attempted to use SMTP key for API
    if (process.env.BREVO_SMTP_KEY?.startsWith("xsmtpsib-")) {
      return {
        success: false,
        error: "BREVO_SMTP_KEY is an SMTP relay key (xsmtpsib-...) and cannot authenticate Brevo REST API v3. Set BREVO_API_KEY (xkeysib-...) for HTTPS adapter.",
        provider: "brevo_api",
      };
    }
    return {
      success: false,
      error: "Missing BREVO_API_KEY for Brevo HTTPS API adapter",
      provider: "brevo_api",
    };
  }

  const fromEmail = options.fromEmail || process.env.EMAIL_FROM_ADDRESS || process.env.EMAIL_FROM || "bfa4d1001@smtp-brevo.com";
  const fromName = options.fromName || process.env.EMAIL_FROM_NAME || "DSC SVCE";

  try {
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "api-key": apiKey,
      },
      body: JSON.stringify({
        sender: { name: fromName, email: fromEmail },
        to: [{ email: options.to }],
        subject: options.subject,
        htmlContent: options.html,
        textContent: options.text || options.html.replace(/<[^>]+>/g, ""),
      }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return {
        success: false,
        error: (data as any).message || `HTTP ${res.status}: ${res.statusText}`,
        provider: "brevo_api",
      };
    }

    return {
      success: true,
      messageId: (data as any).messageId || "brevo-api-ok",
      provider: "brevo_api",
    };
  } catch (err: any) {
    return {
      success: false,
      error: err.message || "Failed to send email via Brevo HTTPS API",
      provider: "brevo_api",
    };
  }
}

/**
 * Provider-independent email sender.
 * Tries configured transport, and automatically falls back if necessary.
 */
export async function sendEmail(options: SendMailOptions): Promise<EmailSendResult> {
  const transportMode = process.env.EMAIL_TRANSPORT || "smtp";
  const fromEmail = options.fromEmail || process.env.EMAIL_FROM_ADDRESS || process.env.EMAIL_FROM || "bfa4d1001@smtp-brevo.com";
  const fromName = options.fromName || process.env.EMAIL_FROM_NAME || "DSC SVCE";

  if (transportMode === "mock") {
    // Info logging permitted for development mock transport
    console.info(`[Email Mock] Sent to: ${options.to} | Subject: ${options.subject}`);
    return {
      success: true,
      messageId: `mock-${Date.now()}`,
      provider: "mock",
    };
  }

  if (transportMode === "brevo_api") {
    return sendViaBrevoApi(options);
  }

  // SMTP Mode
  try {
    const transporter = getBrevoSmtpTransporter();
    const info = await transporter.sendMail({
      from: `"${fromName}" <${fromEmail}>`,
      to: options.to,
      subject: options.subject,
      html: options.html,
      text: options.text || options.html.replace(/<[^>]+>/g, ""),
      replyTo: options.replyTo,
    });

    return {
      success: true,
      messageId: info.messageId,
      provider: "smtp",
    };
  } catch (err: any) {
    console.warn(`[SMTP Warning] SMTP send failed (${err.message}). Attempting Brevo API fallback...`);
    // Fallback to Brevo HTTPS API if SMTP fails
    const apiResult = await sendViaBrevoApi(options);
    if (apiResult.success) {
      return apiResult;
    }
    return {
      success: false,
      error: `SMTP Error: ${err.message}; Fallback API Error: ${apiResult.error}`,
      provider: "smtp",
    };
  }
}
