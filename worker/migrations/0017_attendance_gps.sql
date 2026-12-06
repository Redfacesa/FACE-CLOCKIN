-- Capture device GPS with each attendance punch (face / NFC / QR / PIN).
ALTER TABLE attendance_events ADD COLUMN latitude REAL;
ALTER TABLE attendance_events ADD COLUMN longitude REAL;
ALTER TABLE attendance_events ADD COLUMN accuracy_m REAL;
