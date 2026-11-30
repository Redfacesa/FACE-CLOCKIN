ALTER TABLE companies ADD COLUMN paid_at TEXT;
ALTER TABLE companies ADD COLUMN payment_reference TEXT;
UPDATE companies
SET paid_at = COALESCE(paid_at, created_at)
WHERE lower(contact_email) LIKE '%@redface.co.za'
   OR lower(name) LIKE 'red face%';
