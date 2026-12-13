ALTER TABLE bins DROP CONSTRAINT IF EXISTS bins_status_check;
ALTER TABLE bins ADD CONSTRAINT bins_status_check
  CHECK (status IN ('active', 'blocked', 'deleted'));
