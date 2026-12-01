-- Phase 7 follow-on: assignment site scope + rotatable company API keys

ALTER TABLE assignments ADD COLUMN site_id TEXT;

CREATE INDEX IF NOT EXISTS idx_assignments_site
  ON assignments(company_id, site_id);

CREATE TABLE IF NOT EXISTS company_api_keys (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL,
  label TEXT,
  prefix TEXT NOT NULL,
  token_hash TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  created_at TEXT NOT NULL,
  revoked_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_company_api_keys_company
  ON company_api_keys(company_id, status);
CREATE UNIQUE INDEX IF NOT EXISTS idx_company_api_keys_hash
  ON company_api_keys(token_hash);
