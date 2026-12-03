-- Problem statement mission database and document attachments.
CREATE TABLE IF NOT EXISTS problem_statements (
    id TEXT PRIMARY KEY,
    mission_number TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    track TEXT NOT NULL,
    short_description TEXT NOT NULL,
    problem_statement TEXT NOT NULL,
    background TEXT NOT NULL DEFAULT '',
    objectives TEXT NOT NULL DEFAULT '',
    requirements TEXT NOT NULL DEFAULT '',
    constraints TEXT NOT NULL DEFAULT '',
    deliverables TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft', 'published', 'unpublished')),
    position INTEGER NOT NULL DEFAULT 0,
    created_by TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    published_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_problem_statements_public_order
    ON problem_statements(status, position, mission_number);

CREATE TABLE IF NOT EXISTS problem_statement_attachments (
    id TEXT PRIMARY KEY,
    problem_statement_id TEXT NOT NULL REFERENCES problem_statements(id) ON DELETE CASCADE,
    file_name TEXT NOT NULL,
    mime_type TEXT NOT NULL,
    file_size INTEGER NOT NULL,
    file_data BLOB NOT NULL,
    display_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_problem_statement_attachments_order
    ON problem_statement_attachments(problem_statement_id, display_order);
