import { getDb } from "@/lib/db";
import { enqueueEmail } from "@/lib/email/queue";
import { renderRegistrationEmail } from "@/lib/email/templates";
import crypto from "node:crypto";

export interface RegisterParticipantInput {
  eventId: string;
  fullName: string;
  email: string;
  college: string;
  department: string;
  yearOfStudy: string;
  phone?: string;
  customAnswers?: Record<string, any>;
  ipAddress?: string;
}

export interface RegisterResult {
  success: boolean;
  registrationId?: string;
  checkInCode?: string;
  error?: string;
  fieldErrors?: Record<string, string>;
}

/**
 * Generates an alphanumeric, non-guessable, cryptographically secure registration identifier.
 * Example: BP27-7K9M-2X4Q
 */
export function generateRegistrationId(eventSlug: string): string {
  const prefix = eventSlug.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4) || "REG";
  const chars = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"; // exclude 0, 1, I, O to avoid visual confusion
  let p1 = "";
  let p2 = "";
  const randomBytes = crypto.randomBytes(8);
  for (let i = 0; i < 4; i++) {
    p1 += chars[randomBytes[i] % chars.length];
    p2 += chars[randomBytes[i + 4] % chars.length];
  }
  return `${prefix}-${p1}-${p2}`;
}

/**
 * Generates an opaque random check-in verification token for QR scanner check-in.
 */
export function generateCheckInCode(): string {
  return "CHK-" + crypto.randomBytes(6).toString("hex").toUpperCase();
}

/**
 * Registers a participant with server-side validation, capacity limit enforcement,
 * duplicate protection, and automatic email confirmation queueing.
 */
export async function registerParticipant(input: RegisterParticipantInput): Promise<RegisterResult> {
  const db = getDb();
  const fieldErrors: Record<string, string> = {};

  // 1. Basic sanitization and field validation
  const fullName = (input.fullName || "").trim();
  const email = (input.email || "").trim().toLowerCase();
  const college = (input.college || "").trim();
  const department = (input.department || "").trim();
  const yearOfStudy = (input.yearOfStudy || "").trim();
  const phone = (input.phone || "").trim();

  if (!fullName || fullName.length < 2) {
    fieldErrors.fullName = "Please enter your full name (minimum 2 characters).";
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!email || !emailRegex.test(email)) {
    fieldErrors.email = "Please enter a valid email address.";
  }

  if (!college) {
    fieldErrors.college = "Please enter your college or institution name.";
  }

  if (!department) {
    fieldErrors.department = "Please select or enter your department.";
  }

  if (!yearOfStudy) {
    fieldErrors.yearOfStudy = "Please select your year of study.";
  }

  if (Object.keys(fieldErrors).length > 0) {
    return { success: false, fieldErrors, error: "Validation failed. Please correct the highlighted fields." };
  }

  // 2. Fetch Event and dynamic form fields
  const [eventRes, formFieldsRes] = await Promise.all([
    db.execute({
      sql: "SELECT id, title, slug, status, registration_start, registration_end, capacity, is_published, venue, event_date FROM events WHERE id = ?",
      args: [input.eventId],
    }),
    db.execute({
      sql: "SELECT field_key, label, field_type, required, options_json, validation_regex FROM event_form_fields WHERE event_id = ? ORDER BY display_order ASC",
      args: [input.eventId],
    }),
  ]);

  if (eventRes.rows.length === 0) {
    return { success: false, error: "The requested event could not be found." };
  }

  const event = eventRes.rows[0];

  if (Number(event.is_published) !== 1 || event.status === "archived") {
    return { success: false, error: "Registration is not active for this event." };
  }

  const now = new Date();

  if (event.registration_start) {
    const regStart = new Date(String(event.registration_start));
    if (now < regStart) {
      return { success: false, error: `Registration opens on ${regStart.toLocaleDateString()}.` };
    }
  }

  if (event.registration_end) {
    const regEnd = new Date(String(event.registration_end));
    if (now > regEnd) {
      return { success: false, error: "Registration for this event has closed." };
    }
  }

  // 3. Server-side validation of event-specific form fields
  const customAnswers: Record<string, any> = input.customAnswers || {};

  for (const field of formFieldsRes.rows) {
    const key = String(field.field_key);
    const label = String(field.label);
    const required = Number(field.required) === 1;
    const fieldType = String(field.field_type);
    const options = field.options_json ? JSON.parse(String(field.options_json)) : null;
    const regex = field.validation_regex ? String(field.validation_regex) : null;

    if (key === "phone") {
      if (required && !phone) {
        fieldErrors.phone = `${label} is required.`;
      }
      continue;
    }

    if (["full_name", "email", "college", "department", "year_of_study"].includes(key)) {
      continue;
    }

    // Custom form field validation
    const rawVal = customAnswers[key];
    const valStr = rawVal !== undefined && rawVal !== null ? String(rawVal).trim() : "";

    if (required && (!rawVal || valStr === "")) {
      fieldErrors[key] = `${label} is required.`;
      continue;
    }

    if (valStr !== "") {
      if (fieldType === "select" && Array.isArray(options)) {
        if (!options.includes(valStr)) {
          fieldErrors[key] = `Please select a valid option for ${label}.`;
        }
      } else if (fieldType === "number") {
        if (isNaN(Number(valStr))) {
          fieldErrors[key] = `${label} must be a valid number.`;
        }
      } else if (fieldType === "email") {
        if (!emailRegex.test(valStr)) {
          fieldErrors[key] = `Please enter a valid email for ${label}.`;
        }
      }

      if (regex) {
        try {
          const re = new RegExp(regex);
          if (!re.test(valStr)) {
            fieldErrors[key] = `${label} format is invalid.`;
          }
        } catch {}
      }
    }
  }

  if (Object.keys(fieldErrors).length > 0) {
    return { success: false, fieldErrors, error: "Validation failed. Please correct the highlighted fields." };
  }

  // 4. Duplicate Registration Check
  const duplicateRes = await db.execute({
    sql: "SELECT id FROM registrations WHERE event_id = ? AND email = ?",
    args: [input.eventId, email],
  });

  if (duplicateRes.rows.length > 0) {
    return {
      success: false,
      fieldErrors: { email: "This email address is already registered for this event." },
      error: "You are already registered for this event with this email address.",
    };
  }

  // 5. Generate secure registration ID and check-in code
  const registrationId = generateRegistrationId(String(event.slug));
  const checkInCode = generateCheckInCode();
  const createdAt = now.toISOString();

  const ipHash = input.ipAddress
    ? crypto.createHash("sha256").update(input.ipAddress).digest("hex").slice(0, 16)
    : null;

  // 6. Atomic Capacity Check and Insert in a single transactional statement
  const capacity = event.capacity ? Number(event.capacity) : null;

  try {
    const insertRes = await db.execute({
      sql: `INSERT INTO registrations 
            (id, event_id, full_name, email, college, department, year_of_study, phone, status, answers_json, check_in_code, ip_hash, created_at, updated_at)
            SELECT ?, ?, ?, ?, ?, ?, ?, ?, 'registered', ?, ?, ?, ?, ?
            WHERE (? IS NULL OR (
              SELECT COUNT(*) FROM registrations WHERE event_id = ? AND status != 'cancelled'
            ) < ?)`,
      args: [
        registrationId,
        input.eventId,
        fullName,
        email,
        college,
        department,
        yearOfStudy,
        phone || null,
        Object.keys(customAnswers).length > 0 ? JSON.stringify(customAnswers) : null,
        checkInCode,
        ipHash,
        createdAt,
        createdAt,
        capacity,
        input.eventId,
        capacity,
      ],
    });

    if (insertRes.rowsAffected === 0) {
      return { success: false, error: "Event registration has reached maximum capacity." };
    }
  } catch (err: any) {
    if (err.message && err.message.includes("UNIQUE constraint failed")) {
      return {
        success: false,
        fieldErrors: { email: "This email address is already registered." },
        error: "A registration with this email already exists.",
      };
    }
    throw err;
  }

  // 6. Enqueue Confirmation Email in durable outbox
  const appBaseUrl = process.env.APP_BASE_URL || "http://localhost:3000";
  const lookupUrl = `${appBaseUrl}/lookup?id=${encodeURIComponent(registrationId)}&email=${encodeURIComponent(email)}`;

  const emailContent = renderRegistrationEmail({
    participantName: fullName,
    eventName: String(event.title),
    registrationId,
    checkInCode,
    eventDate: String(event.event_date),
    venue: String(event.venue),
    lookupUrl,
  });

  await enqueueEmail({
    recipient: email,
    subject: emailContent.subject,
    templateName: "registration_confirmation",
    payload: {
      html: emailContent.html,
      text: emailContent.text,
      registrationId,
      checkInCode,
    },
    idempotencyKey: `reg_email_${registrationId}`,
  });

  return {
    success: true,
    registrationId,
    checkInCode,
  };
}

/**
 * Secure participant lookup requiring both registration ID and email
 * to prevent unauthorized data enumeration.
 */
export async function lookupRegistration(registrationId: string, email: string) {
  const db = getDb();

  const res = await db.execute({
    sql: `SELECT r.id, r.full_name, r.email, r.college, r.department, r.year_of_study, r.status, r.check_in_code, r.created_at,
                 e.id as event_id, e.title as event_title, e.event_date, e.venue, e.slug as event_slug,
                 c.certificate_number, c.status as certificate_status
          FROM registrations r
          JOIN events e ON r.event_id = e.id
          LEFT JOIN certificates c ON r.id = c.registration_id AND c.status = 'valid'
          WHERE r.id = ? AND LOWER(r.email) = ?`,
    args: [registrationId.trim(), email.trim().toLowerCase()],
  });

  if (res.rows.length === 0) {
    return null;
  }

  const row = res.rows[0];
  return {
    id: String(row.id),
    fullName: String(row.full_name),
    email: String(row.email),
    college: String(row.college),
    department: String(row.department),
    yearOfStudy: String(row.year_of_study),
    status: String(row.status),
    checkInCode: String(row.check_in_code),
    createdAt: String(row.created_at),
    event: {
      id: String(row.event_id),
      title: String(row.event_title),
      date: String(row.event_date),
      venue: String(row.venue),
      slug: String(row.event_slug),
    },
    certificate: row.certificate_number
      ? {
          number: String(row.certificate_number),
          status: String(row.certificate_status),
        }
      : null,
  };
}
