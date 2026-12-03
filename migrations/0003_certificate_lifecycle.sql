-- Migration 0003: Enable Certificate Reissuance Lifecycle and Historical Audit
-- Relaxes table-level UNIQUE(registration_id) to a partial unique index allowing historical revoked certificates
-- Compatible with SQLite, libSQL, and Cloudflare D1

CREATE TABLE IF NOT EXISTS certificates_new (
    id TEXT PRIMARY KEY,
    certificate_number TEXT UNIQUE NOT NULL,
    registration_id TEXT NOT NULL REFERENCES registrations(id) ON DELETE CASCADE,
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

INSERT INTO certificates_new SELECT * FROM certificates;

DROP TABLE certificates;

ALTER TABLE certificates_new RENAME TO certificates;

CREATE UNIQUE INDEX IF NOT EXISTS idx_certificates_number ON certificates(certificate_number);
CREATE INDEX IF NOT EXISTS idx_certificates_event ON certificates(event_id, status);
CREATE UNIQUE INDEX IF NOT EXISTS idx_certificates_active_reg ON certificates(registration_id) WHERE status = 'valid';
