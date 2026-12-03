import nodemailer from "nodemailer";
import dotenv from "dotenv";

dotenv.config();

const host = process.env.BREVO_SMTP_HOST || "smtp-relay.brevo.com";
const port = parseInt(process.env.BREVO_SMTP_PORT || "587", 10);
const user = process.env.BREVO_SMTP_USER || "bfa4d1001@smtp-brevo.com";
const pass = process.env.BREVO_SMTP_KEY || "";

console.log(`[test-smtp] Testing connection to ${host}:${port} with user: ${user}`);

const transporter = nodemailer.createTransport({
  host,
  port,
  secure: port === 465,
  auth: {
    user,
    pass,
  },
  tls: {
    rejectUnauthorized: true,
  },
});

async function main() {
  try {
    const verified = await transporter.verify();
    console.log(`[test-smtp] SMTP connection verification SUCCESS:`, verified);
  } catch (err) {
    console.error(`[test-smtp] SMTP connection verification FAILED:`, err.message);
  }
}

main();
