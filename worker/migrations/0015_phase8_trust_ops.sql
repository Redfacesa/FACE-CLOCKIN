-- Phase 8: Workforce Trust Ops — audit corrections, alert prefs, POPIA lifecycle.

ALTER TABLE audit_events ADD COLUMN prior_event_id TEXT;

CREATE INDEX IF NOT EXISTS idx_audit_prior
  ON audit_events(company_id, prior_event_id);

ALTER TABLE companies ADD COLUMN notify_clock INTEGER NOT NULL DEFAULT 0;
ALTER TABLE companies ADD COLUMN notify_late INTEGER NOT NULL DEFAULT 1;
ALTER TABLE companies ADD COLUMN notify_approval INTEGER NOT NULL DEFAULT 1;
ALTER TABLE companies ADD COLUMN biometric_retention_days INTEGER NOT NULL DEFAULT 365;

CREATE TABLE IF NOT EXISTS erasure_requests (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL,
  employee_id TEXT NOT NULL,
  requested_by TEXT,
  reason TEXT,
  status TEXT NOT NULL,
  completed_at TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_erasure_company
  ON erasure_requests(company_id, created_at);
