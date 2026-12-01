-- Phase 2: pose labels for center-first matching and Vectorize sync.
ALTER TABLE face_templates ADD COLUMN pose TEXT;
CREATE INDEX IF NOT EXISTS idx_face_company_pose ON face_templates(company_id, status, pose);
