-- DSC Event Portfolio Platform: Relational Database Schema
-- Compatible with SQLite, libSQL, and Cloudflare D1

PRAGMA foreign_keys = ON;

-- 1. Events Table
CREATE TABLE IF NOT EXISTS events (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    slug TEXT UNIQUE NOT NULL,
    number TEXT NOT NULL,
    description TEXT NOT NULL,
    detailed_description TEXT NOT NULL,
    category TEXT NOT NULL,
    status TEXT NOT NULL CHECK(status IN ('draft', 'coming', 'ongoing', 'completed', 'archived')),
    venue TEXT NOT NULL,
    academic_year TEXT NOT NULL,
    event_date TEXT NOT NULL,
    registration_start TEXT,
    registration_end TEXT,
    capacity INTEGER,
    is_published INTEGER NOT NULL DEFAULT 1,
    certificate_enabled INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_events_slug ON events(slug);
CREATE INDEX IF NOT EXISTS idx_events_status ON events(status);

-- 2. Event Dynamic Form Fields Table
CREATE TABLE IF NOT EXISTS event_form_fields (
    id TEXT PRIMARY KEY,
    event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    field_key TEXT NOT NULL,
    label TEXT NOT NULL,
    field_type TEXT NOT NULL CHECK(field_type IN ('text', 'email', 'number', 'tel', 'select', 'textarea', 'checkbox')),
    required INTEGER NOT NULL DEFAULT 0,
    placeholder TEXT,
    options_json TEXT,
    validation_regex TEXT,
    display_order INTEGER NOT NULL DEFAULT 0,
    UNIQUE(event_id, field_key)
);

CREATE INDEX IF NOT EXISTS idx_event_form_fields_event ON event_form_fields(event_id, display_order);

-- 3. Registrations Table
CREATE TABLE IF NOT EXISTS registrations (
    id TEXT PRIMARY KEY,
    event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL,
    college TEXT NOT NULL,
    department TEXT NOT NULL,
    year_of_study TEXT NOT NULL,
    phone TEXT,
    status TEXT NOT NULL CHECK(status IN ('registered', 'confirmed', 'attended', 'cancelled', 'waitlisted')),
    answers_json TEXT,
    check_in_code TEXT UNIQUE NOT NULL,
    ip_hash TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    UNIQUE(event_id, email)
);

CREATE INDEX IF NOT EXISTS idx_registrations_event ON registrations(event_id, status);
CREATE INDEX IF NOT EXISTS idx_registrations_email ON registrations(email);
CREATE INDEX IF NOT EXISTS idx_registrations_checkin ON registrations(check_in_code);

-- 4. Attendance Records Table
CREATE TABLE IF NOT EXISTS attendance_records (
    id TEXT PRIMARY KEY,
    registration_id TEXT UNIQUE NOT NULL REFERENCES registrations(id) ON DELETE CASCADE,
    event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    scanned_by TEXT NOT NULL,
    method TEXT NOT NULL CHECK(method IN ('qr_scan', 'manual')),
    notes TEXT,
    attended_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_attendance_event ON attendance_records(event_id);

-- 5. Admin Users Table
CREATE TABLE IF NOT EXISTS admin_users (
    id TEXT PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    password_salt TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('superadmin', 'admin', 'volunteer')),
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    last_login_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_admin_users_email ON admin_users(email);

-- 6. Admin Sessions Table
CREATE TABLE IF NOT EXISTS admin_sessions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
    token_hash TEXT UNIQUE NOT NULL,
    expires_at TEXT NOT NULL,
    ip_address TEXT,
    user_agent TEXT,
    created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_admin_sessions_token ON admin_sessions(token_hash);
CREATE INDEX IF NOT EXISTS idx_admin_sessions_expiry ON admin_sessions(expires_at);

-- 7. Certificates Table
CREATE TABLE IF NOT EXISTS certificates (
    id TEXT PRIMARY KEY,
    certificate_number TEXT UNIQUE NOT NULL,
    registration_id TEXT UNIQUE NOT NULL REFERENCES registrations(id) ON DELETE CASCADE,
    event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    recipient_name TEXT NOT NULL,
    recipient_email TEXT NOT NULL,
    category TEXT NOT NULL CHECK(category IN ('Participation', 'Excellence', 'Winner', 'Runner-up', 'Organizer', 'Volunteer', 'Speaker')),
    issue_date TEXT NOT NULL,
    status TEXT NOT NULL CHECK(status IN ('valid', 'revoked')),
    revocation_reason TEXT,
    revoked_at TEXT,
    revoked_by TEXT,
    pdf_file_path TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_certificates_number ON certificates(certificate_number);
CREATE INDEX IF NOT EXISTS idx_certificates_event ON certificates(event_id, status);

-- 8. Certificate Issuance Events / Audit
CREATE TABLE IF NOT EXISTS certificate_issuance_events (
    id TEXT PRIMARY KEY,
    certificate_id TEXT NOT NULL REFERENCES certificates(id) ON DELETE CASCADE,
    action TEXT NOT NULL CHECK(action IN ('issued', 'downloaded', 'verified', 'revoked', 'reissued', 'emailed')),
    performed_by TEXT NOT NULL,
    details TEXT,
    created_at TEXT NOT NULL
);

-- 9. Durable Email Outbox Jobs Table
CREATE TABLE IF NOT EXISTS email_jobs (
    id TEXT PRIMARY KEY,
    recipient TEXT NOT NULL,
    subject TEXT NOT NULL,
    template_name TEXT NOT NULL,
    payload_json TEXT NOT NULL,
    status TEXT NOT NULL CHECK(status IN ('pending', 'processing', 'sent', 'failed')),
    attempts INTEGER NOT NULL DEFAULT 0,
    max_attempts INTEGER NOT NULL DEFAULT 5,
    next_retry_at TEXT NOT NULL,
    last_error TEXT,
    sent_at TEXT,
    idempotency_key TEXT UNIQUE NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_email_jobs_status_retry ON email_jobs(status, next_retry_at);
CREATE INDEX IF NOT EXISTS idx_email_jobs_idempotency ON email_jobs(idempotency_key);

-- 10. Audit Logs Table
CREATE TABLE IF NOT EXISTS audit_logs (
    id TEXT PRIMARY KEY,
    user_id TEXT,
    action TEXT NOT NULL,
    entity_type TEXT NOT NULL,
    entity_id TEXT NOT NULL,
    ip_address TEXT,
    details_json TEXT,
    created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON audit_logs(action, created_at);

-- 11. Event Gallery Assets Table
CREATE TABLE IF NOT EXISTS event_gallery_assets (
    id TEXT PRIMARY KEY,
    event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    image_url TEXT NOT NULL,
    caption TEXT,
    display_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_gallery_event ON event_gallery_assets(event_id, display_order);
