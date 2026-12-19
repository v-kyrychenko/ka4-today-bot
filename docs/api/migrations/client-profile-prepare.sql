-- Run before releasing the revised client API.
BEGIN;
ALTER TABLE client
    ADD COLUMN IF NOT EXISTS height numeric,
    ALTER COLUMN birthday DROP NOT NULL,
    ALTER COLUMN lang DROP NOT NULL;
COMMIT;

SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_schema = current_schema() AND table_name = 'client'
    AND column_name IN ('height', 'birthday', 'lang')
ORDER BY column_name;
