import { createClient } from "@libsql/client";
import crypto from "node:crypto";
import dotenv from "dotenv";

dotenv.config();

const dbUrl = process.env.DATABASE_URL || "file:data/dsc_events.db";
const authToken = process.env.DATABASE_AUTH_TOKEN || undefined;

const db = createClient({
  url: dbUrl,
  authToken,
});

function hashPassword(password, salt) {
  return crypto.scryptSync(password, salt, 64).toString("hex");
}

async function main() {
  console.log("[seed] Starting database seed...");

  const now = new Date().toISOString();

  // 1. Seed Admin User (ONLY if explicitly configured in environment)
  const adminEmail = process.env.ADMIN_BOOTSTRAP_EMAIL || process.env.ADMIN_DEFAULT_EMAIL;
  const adminPassword = process.env.ADMIN_BOOTSTRAP_PASSWORD || process.env.ADMIN_DEFAULT_PASSWORD;

  if (adminEmail && adminPassword) {
    const salt = crypto.randomBytes(16).toString("hex");
    const passwordHash = hashPassword(adminPassword, salt);
    const adminId = "usr_" + crypto.randomBytes(8).toString("hex");

    const existingAdmin = await db.execute({
      sql: "SELECT id FROM admin_users WHERE email = ?",
      args: [adminEmail],
    });

    if (existingAdmin.rows.length === 0) {
      await db.execute({
        sql: `INSERT INTO admin_users (id, email, name, password_hash, password_salt, role, is_active, created_at)
              VALUES (?, ?, ?, ?, ?, ?, 1, ?)`,
        args: [adminId, adminEmail, "DSC Lead Administrator", passwordHash, salt, "superadmin", now],
      });
      console.log(`[seed] Admin user created from environment: ${adminEmail}`);
    } else {
      console.log(`[seed] Admin user ${adminEmail} already exists.`);
    }
  } else {
    console.log("[seed] No ADMIN_BOOTSTRAP_PASSWORD configured in environment. Skipping admin creation.");
    console.log("[seed] Use 'npm run admin:bootstrap' to securely initialize the first-run administrator account.");
  }

  // 2. Seed Blueprints'27 (Flagship Event)
  const blueprintsDesc = "Our flagship hackathon journey connecting students with real-world, high-impact problem statements from leading companies to a 24-hour Grand Finale.";
  const blueprintsDetail = "Our flagship event, Blueprints, is an ultimate hackathon journey that brings together innovation, technical brilliance and industry-level problem-solving. This event connects students with real-world, high-impact problem statements sourced from leading companies like Hyundai, Revinova and Clustrex Data. The hackathon follows a rigorous three-phase approach, beginning with abstract submissions, progressing to a round 2 online hackathon and culminating in a 24-hour Grand Finale offline hackathon. The event is a testament to the talent and dedication of our participants and the unwavering support of our esteemed judges, faculty and coordinators.";

  await db.execute({
    sql: `INSERT OR REPLACE INTO events 
          (id, title, slug, number, description, detailed_description, category, status, venue, academic_year, event_date, registration_start, registration_end, capacity, is_published, certificate_enabled, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, ?, ?)`,
    args: [
      "blueprints-27",
      "Blueprints’27",
      "blueprints-27",
      "05",
      blueprintsDesc,
      blueprintsDetail,
      "Flagship hackathon",
      "coming",
      "",
      "2026-27",
      "February 19–20, 2027",
      "2026-10-01T00:00:00Z",
      "2027-02-15T23:59:59Z",
      250,
      now,
      now,
    ],
  });

  // Seed Form Fields for Blueprints'27
  const fields = [
    {
      key: "full_name",
      label: "Full Name",
      type: "text",
      required: 1,
      placeholder: "e.g. Anandha Krishnan",
      order: 1,
    },
    {
      key: "email",
      label: "Email Address",
      type: "email",
      required: 1,
      placeholder: "name@example.com",
      order: 2,
    },
    {
      key: "college",
      label: "College / Institution",
      type: "text",
      required: 1,
      placeholder: "Sri Venkateswara College of Engineering",
      order: 3,
    },
    {
      key: "department",
      label: "Department",
      type: "select",
      required: 1,
      options: ["Computer Science & Engineering", "Information Technology", "Artificial Intelligence & Data Science", "Electronics & Communication", "Electrical & Electronics", "Mechanical Engineering", "Biotechnology", "Other"],
      order: 4,
    },
    {
      key: "year_of_study",
      label: "Year of Study",
      type: "select",
      required: 1,
      options: ["1st Year", "2nd Year", "3rd Year", "4th Year"],
      order: 5,
    },
    {
      key: "phone",
      label: "Phone / WhatsApp Number",
      type: "tel",
      required: 1,
      placeholder: "+91 98765 43210",
      order: 6,
    },
    {
      key: "team_name",
      label: "Team Name (if participating as team)",
      type: "text",
      required: 0,
      placeholder: "e.g. ByteCraft",
      order: 7,
    },
    {
      key: "github_url",
      label: "GitHub / Portfolio URL",
      type: "text",
      required: 0,
      placeholder: "https://github.com/username",
      order: 8,
    },
    {
      key: "track_preference",
      label: "Preferred Problem Statement Track",
      type: "select",
      required: 0,
      options: ["AI & Agentic Systems", "Smart Mobility & Autonomous Tech", "Data Engineering & Analytics", "Open Innovation"],
      order: 9,
    },
  ];

  for (const f of fields) {
    const fieldId = `fld_bp27_${f.key}`;
    await db.execute({
      sql: `INSERT OR REPLACE INTO event_form_fields 
            (id, event_id, field_key, label, field_type, required, placeholder, options_json, display_order)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        fieldId,
        "blueprints-27",
        f.key,
        f.label,
        f.type,
        f.required,
        f.placeholder || null,
        f.options ? JSON.stringify(f.options) : null,
        f.order,
      ],
    });
  }

  // 3. Seed HackCraft Event
  await db.execute({
    sql: `INSERT OR REPLACE INTO events 
          (id, title, slug, number, description, detailed_description, category, status, venue, academic_year, event_date, registration_start, registration_end, capacity, is_published, certificate_enabled, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, ?, ?)`,
    args: [
      "hackcraft",
      "HackCraft",
      "hackcraft",
      "01",
      "A hands-on workshop designed to prepare students for hackathons — problem understanding, fast prototyping, and delivering a winning pitch under time pressure.",
      "HackCraft is a hands-on workshop designed to prepare students for hackathons. Most students walk into a hackathon without knowing what judges actually look for, how to think through a problem statement, or how to build and pitch a solution under time pressure. HackCraft is built to fix exactly that.",
      "Workshop & Hackathon",
      "coming",
      "Placement Cell Presentation Hall · SVCE Campus",
      "2026-27",
      "Friday, August 14, 2026",
      "2026-07-01T00:00:00Z",
      "2026-08-13T18:00:00Z",
      120,
      now,
      now,
    ],
  });

  // 4. Seed Past Completed Events
  const pastEvents = [
    {
      id: "blueprints-2025",
      title: "Blueprints 24",
      slug: "blueprints-2025",
      number: "11",
      description: "Our premier 24-hour offline hackathon connecting student developers with industry problem statements and mentorship.",
      detailed: "Blueprints’25 brought together top student developers from across regions for a 24-hour coding sprint. Teams tackled real-world problem statements provided by industry partners, received mentorship from experienced engineers, and demonstrated functioning software prototypes at the grand finale.",
      category: "Flagship hackathon",
      date: "March 14–15, 2025",
      venue: "SVCE Campus",
      academicYear: "2024-25",
    },
    {
      id: "devcon-2025",
      title: "DevCon 2024",
      slug: "devcon-2025",
      number: "10",
      description: "A flagship developer challenge where technical problem-solving meets physical charts and live solution pitches.",
      detailed: "Devcon 2025 challenged student teams to solve real-world industry problems under strict time constraints. Participants synthesized technical architectures with physical charts and pitched their final prototypes to a panel of expert judges.",
      category: "Challenge",
      date: "October 19, 2024",
      venue: "Main Auditorium · SVCE campus",
      academicYear: "2024-25",
    },
    {
      id: "dprep-2026",
      title: "DPREP: Placement DSA Bootcamp",
      slug: "dprep-2026",
      number: "09",
      description: "An intensive placement-focused Data Structures and Algorithms bootcamp designed to sharpen interview problem solving.",
      detailed: "DPREP brought together aspiring software engineers for a focused algorithmic problem-solving sprint. Domain leads covered array mutations, sliding windows, graph traversals, and dynamic programming patterns commonly tested in technical campus placement interviews.",
      category: "Problem solving",
      date: "January 22, 2026",
      venue: "Seminar Hall · SVCE campus",
      academicYear: "2025-26",
    },
  ];

  for (const pe of pastEvents) {
    await db.execute({
      sql: `INSERT OR REPLACE INTO events 
            (id, title, slug, number, description, detailed_description, category, status, venue, academic_year, event_date, capacity, is_published, certificate_enabled, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, 'completed', ?, ?, ?, 200, 1, 1, ?, ?)`,
      args: [
        pe.id,
        pe.title,
        pe.slug,
        pe.number,
        pe.description,
        pe.detailed,
        pe.category,
        pe.venue,
        pe.academicYear,
        pe.date,
        now,
        now,
      ],
    });
  }

  // 5. Seed demo data ONLY if explicitly requested (e.g. local testing)
  if (process.env.SEED_DEMO_DATA === "true") {
    const demoRegId = "BP27-TEST-DEMO";
    const demoCheckIn = "CHK-" + crypto.randomBytes(6).toString("hex").toUpperCase();
    await db.execute({
      sql: `INSERT OR REPLACE INTO registrations 
            (id, event_id, full_name, email, college, department, year_of_study, phone, status, answers_json, check_in_code, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'attended', ?, ?, ?, ?)`,
      args: [
        demoRegId,
        "blueprints-27",
        "Demo Participant",
        "demo.participant@svce.ac.in",
        "Sri Venkateswara College of Engineering",
        "Computer Science & Engineering",
        "3rd Year",
        "+91 99999 88888",
        JSON.stringify({ track_preference: "AI & Agentic Systems" }),
        demoCheckIn,
        now,
        now,
      ],
    });

    // Seed demo attendance record
    await db.execute({
      sql: `INSERT OR REPLACE INTO attendance_records 
            (id, registration_id, event_id, scanned_by, method, attended_at)
            VALUES (?, ?, ?, 'admin', 'manual', ?)`,
      args: ["att_demo_1", demoRegId, "blueprints-27", now],
    });

    // Seed demo certificate
    const demoCertNumber = "CERT-BP27-DEMO-9999";
    await db.execute({
      sql: `INSERT OR REPLACE INTO certificates 
            (id, certificate_number, registration_id, event_id, recipient_name, recipient_email, category, issue_date, status, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, 'Participation', '2027-02-20', 'valid', ?, ?)`,
      args: [
        "cert_demo_1",
        demoCertNumber,
        demoRegId,
        "blueprints-27",
        "Demo Participant",
        "demo.participant@svce.ac.in",
        now,
        now,
      ],
    });

    console.log(`[seed] Demo participant seeded: ${demoRegId}`);
    console.log(`[seed] Demo certificate seeded: ${demoCertNumber}`);
  } else {
    console.log("[seed] Production mode: skipping demo participant seed. (Set SEED_DEMO_DATA=true to include demo entries)");
  }

  console.log(`[seed] Seed completed successfully.`);
}

main().catch((err) => {
  console.error("[seed] Seed failed:", err);
  process.exit(1);
});
