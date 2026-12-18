CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  role TEXT NOT NULL CHECK (role IN ('Creator', 'Reviewer')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS requests (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  status TEXT NOT NULL CHECK (
    status IN ('Draft', 'Submitted', 'Approved', 'Rejected', 'Cancelled')
  ),
  created_by TEXT NOT NULL REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_requests_status ON requests (status);
CREATE INDEX IF NOT EXISTS idx_requests_created_by ON requests (created_by);

INSERT INTO users (id, role) VALUES
  ('user-creator-1', 'Creator'),
  ('user-reviewer-1', 'Reviewer')
ON CONFLICT (id) DO NOTHING;

INSERT INTO requests (id, title, description, status, created_by) VALUES
  (
    'req-seed-1',
    'Provision staging database backup',
    'Enable automated daily snapshots for the staging PostgreSQL cluster with 14-day retention.',
    'Draft',
    'user-creator-1'
  ),
  (
    'req-seed-2',
    'Upgrade CI runner image',
    'Move GitHub Actions runners to Node 22 LTS and cache pnpm/npm artifacts.',
    'Submitted',
    'user-creator-1'
  )
ON CONFLICT (id) DO NOTHING;
