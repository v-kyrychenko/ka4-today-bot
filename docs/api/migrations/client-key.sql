-- Apply before releasing the client API that reads and writes key.
BEGIN;
ALTER TABLE client
    ADD COLUMN key uuid NOT NULL DEFAULT gen_random_uuid(),
    ADD CONSTRAINT client_key_unique UNIQUE (key);
COMMIT;

-- Verify the UUID type, default and unique constraint.
SELECT data_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_schema = current_schema() AND table_name = 'client' AND column_name = 'key';

SELECT pg_get_constraintdef(oid) AS constraint_definition
FROM pg_constraint
WHERE conrelid = 'client'::regclass AND conname = 'client_key_unique';

SELECT count(*) AS total_clients, count(DISTINCT key) AS unique_keys
FROM client;

-- Rollback after reverting the API. Dropping the column discards all stored keys.
-- BEGIN;
-- ALTER TABLE client DROP COLUMN IF EXISTS key;
-- COMMIT;
