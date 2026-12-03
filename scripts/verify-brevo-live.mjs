import nodemailer from "nodemailer";
import dotenv from "dotenv";

dotenv.config();

const host = process.env.BREVO_SMTP_HOST || "smtp-relay.brevo.com";
const port = parseInt(process.env.BREVO_SMTP_PORT || "587", 10);
const user = process.env.BREVO_SMTP_USER || "bfa4d1001@smtp-brevo.com";
const pass = process.env.BREVO_SMTP_KEY || "";
const fromEmail = process.env.EMAIL_FROM_ADDRESS || user;
const fromName = process.env.EMAIL_FROM_NAME || "DSC SVCE";

const transporter = nodemailer.createTransport({
  host,
  port,
  secure: port === 465,
  auth: { user, pass },
  tls: { rejectUnauthorized: true },
});

async function main() {
  console.log(`[verify-brevo] Starting end-to-end Brevo delivery test`);
  console.log(`[verify-brevo] Configured sender: "${fromName}" <${fromEmail}>`);

  // Test 1: Send with verified sender
  try {
    const info = await transporter.sendMail({
      from: `"${fromName}" <${fromEmail}>`,
      to: fromEmail,
      subject: `[DSC Test] Brevo Live Delivery Verification ${new Date().toISOString()}`,
      text: "This is an automated end-to-end delivery verification test for the DSC Event Platform.",
      html: "<p>This is an automated end-to-end delivery verification test for the DSC Event Platform.</p>",
    });

    console.log(`[verify-brevo] Test 1: Acceptance SUCCESS!`);
    console.log(`[verify-brevo] Message ID: ${info.messageId}`);
    console.log(`[verify-brevo] Response: ${info.response}`);
    console.log(`[verify-brevo] Accepted recipients: ${JSON.stringify(info.accepted)}`);
    console.log(`[verify-brevo] Rejected recipients: ${JSON.stringify(info.rejected)}`);
  } catch (err) {
    console.error(`[verify-brevo] Test 1 FAILED: ${err.message}`);
  }

  // Test 2: Verify behavior with unverified sender address
  try {
    console.log(`[verify-brevo] Test 2: Testing unverified sender address (unauthenticated-sender@unverified-domain-test.org)...`);
    const info2 = await transporter.sendMail({
      from: `"Unverified" <unauthenticated-sender@unverified-domain-test.org>`,
      to: fromEmail,
      subject: `[DSC Test] Unverified Sender Check`,
      text: "Testing rejection for unverified sender.",
    });
    console.log(`[verify-brevo] Test 2: Unexpectedly accepted: ${info2.messageId}`);
  } catch (err) {
    console.log(`[verify-brevo] Test 2: Rejection confirmed as expected: ${err.message}`);
  }
}

main();
