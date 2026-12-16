ALTER TABLE racks
  ADD COLUMN IF NOT EXISTS storage_type TEXT NOT NULL DEFAULT 'shelf';

UPDATE racks
SET storage_type = 'floor'
WHERE is_floor_storage AND storage_type = 'shelf';

ALTER TABLE racks DROP CONSTRAINT IF EXISTS racks_storage_type_check;
ALTER TABLE racks ADD CONSTRAINT racks_storage_type_check
  CHECK (storage_type IN ('shelf', 'floor', 'area'));
