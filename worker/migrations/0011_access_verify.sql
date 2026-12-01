-- Phase 5: sites/zones, subject kinds, permissions, visitor credentials, asset custody

CREATE TABLE IF NOT EXISTS sites (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL,
  name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sites_company ON sites(company_id, status);

CREATE TABLE IF NOT EXISTS zones (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL,
  site_id TEXT NOT NULL,
  name TEXT NOT NULL,
  code TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_zones_company ON zones(company_id, status);
CREATE INDEX IF NOT EXISTS idx_zones_site ON zones(company_id, site_id);

CREATE TABLE IF NOT EXISTS permissions (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL,
  subject_id TEXT,
  zone_id TEXT,
  action_kind TEXT NOT NULL,
  window_start TEXT,
  window_end TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_permissions_subject
  ON permissions(company_id, subject_id, action_kind, status);
CREATE INDEX IF NOT EXISTS idx_permissions_zone
  ON permissions(company_id, zone_id, action_kind, status);

CREATE TABLE IF NOT EXISTS assets (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL,
  name TEXT NOT NULL,
  tag TEXT,
  status TEXT NOT NULL DEFAULT 'in_store',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_assets_company ON assets(company_id, status);

CREATE TABLE IF NOT EXISTS asset_custody (
  asset_id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL,
  subject_id TEXT NOT NULL,
  assignment_id TEXT,
  held_since TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_custody_company_subject
  ON asset_custody(company_id, subject_id);

ALTER TABLE stations ADD COLUMN zone_id TEXT;
ALTER TABLE employees ADD COLUMN kind TEXT DEFAULT 'employee';
ALTER TABLE credentials ADD COLUMN expires_at TEXT;
ALTER TABLE credentials ADD COLUMN label TEXT;

UPDATE employees SET kind = 'employee' WHERE kind IS NULL;

INSERT INTO sites (id, company_id, name, status, created_at, updated_at)
SELECT lower(hex(randomblob(16))), id, 'Main site', 'active', datetime('now'), datetime('now')
FROM companies
WHERE id NOT IN (SELECT company_id FROM sites);
