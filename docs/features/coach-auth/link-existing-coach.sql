-- Apply manually if public.coach already exists without a sub column.
ALTER TABLE public.coach ADD COLUMN sub varchar(255);

-- STOP: populate every existing row with its actual Cognito subject first.
-- Preserve coach IDs: client.coach_id refers to these values.
-- Example only: UPDATE public.coach SET sub = '<real-cognito-sub>' WHERE id = <existing-coach-id>;

-- Execute these statements only after completing the backfill above.
ALTER TABLE public.coach ALTER COLUMN sub SET NOT NULL;
ALTER TABLE public.coach ADD CONSTRAINT coach_sub_unique UNIQUE (sub);
