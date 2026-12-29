-- Phase 2: track Vectorize sync state so D1 remains the identity authority.
CREATE TABLE IF NOT EXISTS face_vector_sync (
  template_id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL,
  employee_id TEXT NOT NULL,
  pose TEXT,
  vector_id TEXT NOT NULL,
  status TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  last_error TEXT,
  mutation_id TEXT,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_face_vector_sync_status ON face_vector_sync(status, updated_at);
CREATE INDEX IF NOT EXISTS idx_face_vector_sync_company ON face_vector_sync(company_id, status);

CREATE TABLE IF NOT EXISTS face_index_runs (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  started_at TEXT NOT NULL,
  finished_at TEXT,
  status TEXT NOT NULL,
  expected INTEGER,
  indexed INTEGER,
  failed INTEGER,
  detail TEXT
);
