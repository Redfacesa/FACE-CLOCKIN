-- Phase 4: Assignment → Action → Evidence → Approval → Outcome (+ append-only audit)
-- Workforce jobs first. Clock punches dual-write into actions without requiring an assignment.

CREATE TABLE IF NOT EXISTS assignments (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL,
  subject_id TEXT,
  type TEXT NOT NULL DEFAULT 'job',
  reference TEXT,
  title TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  window_start TEXT,
  window_end TEXT,
  metadata_json TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_assignments_company_status
  ON assignments(company_id, status, updated_at);
CREATE INDEX IF NOT EXISTS idx_assignments_subject
  ON assignments(company_id, subject_id, status);

CREATE TABLE IF NOT EXISTS actions (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL,
  assignment_id TEXT,
  subject_id TEXT,
  kind TEXT NOT NULL,
  method TEXT,
  station_id TEXT,
  attendance_event_id TEXT,
  occurred_at TEXT NOT NULL,
  result TEXT NOT NULL DEFAULT 'accepted',
  permission_snapshot_json TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_actions_company_time
  ON actions(company_id, occurred_at);
CREATE INDEX IF NOT EXISTS idx_actions_assignment
  ON actions(company_id, assignment_id, occurred_at);
CREATE INDEX IF NOT EXISTS idx_actions_attendance
  ON actions(attendance_event_id);

CREATE TABLE IF NOT EXISTS evidence (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL,
  action_id TEXT,
  assignment_id TEXT,
  kind TEXT NOT NULL,
  object_key TEXT,
  payload_json TEXT,
  captured_at TEXT NOT NULL,
  captured_by TEXT
);

CREATE INDEX IF NOT EXISTS idx_evidence_assignment
  ON evidence(company_id, assignment_id, captured_at);
CREATE INDEX IF NOT EXISTS idx_evidence_action
  ON evidence(company_id, action_id, captured_at);

CREATE TABLE IF NOT EXISTS approvals (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL,
  assignment_id TEXT,
  action_id TEXT,
  approver_user_id TEXT,
  approver_subject_id TEXT,
  method TEXT NOT NULL,
  decision TEXT NOT NULL,
  decided_at TEXT NOT NULL,
  note TEXT
);

CREATE INDEX IF NOT EXISTS idx_approvals_assignment
  ON approvals(company_id, assignment_id, decided_at);

CREATE TABLE IF NOT EXISTS outcomes (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL,
  assignment_id TEXT,
  action_id TEXT,
  kind TEXT NOT NULL,
  payload_json TEXT,
  recorded_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_outcomes_assignment
  ON outcomes(company_id, assignment_id, recorded_at);

CREATE TABLE IF NOT EXISTS audit_events (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL,
  actor_user_id TEXT,
  actor_subject_id TEXT,
  subject_id TEXT,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  event_name TEXT NOT NULL,
  method TEXT,
  correlation_id TEXT,
  payload_json TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_audit_company_time
  ON audit_events(company_id, created_at);
CREATE INDEX IF NOT EXISTS idx_audit_entity
  ON audit_events(company_id, entity_type, entity_id, created_at);
