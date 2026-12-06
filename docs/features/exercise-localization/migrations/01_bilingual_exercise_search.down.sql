-- Restore the pre-migration localized table and original function (including its pre-existing search failure).
-- Roll application code back together with this migration. Keep the legacy catalog available.
BEGIN;
SET LOCAL lock_timeout = '5s';
LOCK TABLE public.dict_exercise, public.dict_exercise_legacy IN SHARE ROW EXCLUSIVE MODE;

DO $$
DECLARE
    reference record;
BEGIN
    IF EXISTS (
        SELECT 1 FROM public.dict_exercise d
        LEFT JOIN public.dict_exercise_legacy l ON l.key = d.key
        WHERE l.id IS NULL OR l.id <> d.id
    ) THEN
        RAISE EXCEPTION 'Rollback requires matching legacy IDs; reconcile exercises added after migration first';
    END IF;
    FOR reference IN
        SELECT conrelid::regclass AS relation, conname, pg_get_constraintdef(oid) AS definition
        FROM pg_constraint WHERE contype = 'f' AND confrelid = 'public.dict_exercise'::regclass
    LOOP
        EXECUTE format('ALTER TABLE %s DROP CONSTRAINT %I', reference.relation, reference.conname);
        EXECUTE format('ALTER TABLE %s ADD CONSTRAINT %I %s', reference.relation, reference.conname,
            replace(replace(reference.definition,
                'REFERENCES public.dict_exercise(', 'REFERENCES public.dict_exercise_legacy('),
                'REFERENCES dict_exercise(', 'REFERENCES public.dict_exercise_legacy('));
    END LOOP;
END;
$$;

DROP FUNCTION public.search_dict_exercises(text, integer, integer);
ALTER FUNCTION public.search_dict_exercises_before_bilingual(text, integer, integer) RENAME TO search_dict_exercises;
DROP TRIGGER trg_dict_exercise_fill_search_text ON public.dict_exercise;
DROP FUNCTION public.dict_exercise_fill_bilingual_search();
DROP INDEX public.idx_dict_exercise_bilingual_search_vector;
DROP INDEX public.idx_dict_exercise_bilingual_search_text;
ALTER TABLE public.dict_exercise
    DROP CONSTRAINT dict_exercise_localized_name_check,
    DROP COLUMN search_vector;

UPDATE public.dict_exercise
SET name = (name - 'uk') || jsonb_build_object('ua', name->'uk'),
    instructions = CASE WHEN instructions ? 'uk'
        THEN (instructions - 'uk') || jsonb_build_object('ua', instructions->'uk') ELSE instructions END,
    search_text = lower(public.unaccent(concat_ws(' ', name->>'uk', name->>'en')));

DROP FUNCTION public.normalize_exercise_search(text);
CREATE TRIGGER trg_dict_exercise_fill_search_text BEFORE INSERT OR UPDATE OF name ON public.dict_exercise
FOR EACH ROW EXECUTE FUNCTION public.dict_exercise_fill_search_text();
COMMIT;
