-- Phase 7: multi-site station linkage + outbound integration webhooks

ALTER TABLE stations ADD COLUMN site_id TEXT;

UPDATE stations
SET site_id = (
  SELECT zones.site_id FROM zones
  WHERE zones.id = stations.zone_id AND zones.company_id = stations.company_id
)
WHERE zone_id IS NOT NULL AND site_id IS NULL;

UPDATE stations
SET site_id = (
  SELECT sites.id FROM sites
  WHERE sites.company_id = stations.company_id
  ORDER BY sites.created_at
  LIMIT 1
)
WHERE site_id IS NULL;

CREATE INDEX IF NOT EXISTS idx_stations_site ON stations(company_id, site_id);

CREATE TABLE IF NOT EXISTS integration_webhooks (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL,
  url TEXT NOT NULL,
  secret TEXT NOT NULL,
  events_json TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_webhooks_company
  ON integration_webhooks(company_id, status);
