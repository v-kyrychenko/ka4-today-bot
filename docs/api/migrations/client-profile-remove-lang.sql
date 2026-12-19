-- Run after all instances of the previous client API have been retired.
BEGIN;
ALTER TABLE client DROP COLUMN IF EXISTS lang;
COMMIT;

-- Only tg_user.lang should remain.
SELECT table_name, column_name
FROM information_schema.columns
WHERE table_schema = current_schema() AND table_name IN ('client', 'tg_user')
    AND column_name = 'lang';
