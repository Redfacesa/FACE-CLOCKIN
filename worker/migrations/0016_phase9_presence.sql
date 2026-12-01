-- Phase 9: Access Presence Ops — capacity, live occupancy, zone exit.

ALTER TABLE zones ADD COLUMN capacity INTEGER;

CREATE TABLE IF NOT EXISTS zone_presence (
  company_id TEXT NOT NULL,
  zone_id TEXT NOT NULL,
  subject_id TEXT NOT NULL,
  entered_at TEXT NOT NULL,
  enter_action_id TEXT NOT NULL,
  station_id TEXT,
  PRIMARY KEY (company_id, zone_id, subject_id)
);

CREATE INDEX IF NOT EXISTS idx_presence_zone
  ON zone_presence(company_id, zone_id, entered_at);

CREATE INDEX IF NOT EXISTS idx_presence_subject
  ON zone_presence(company_id, subject_id);
