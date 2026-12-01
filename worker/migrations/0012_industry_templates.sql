-- Phase 6: track which industry starter pack was applied to a company
ALTER TABLE companies ADD COLUMN industry_template TEXT;
ALTER TABLE companies ADD COLUMN industry_template_applied_at TEXT;
