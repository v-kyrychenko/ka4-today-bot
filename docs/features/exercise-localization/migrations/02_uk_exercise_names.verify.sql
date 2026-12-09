-- Read-only verification of representative names, both search languages, and derived search data.
DO $verify$
DECLARE
    expected record;
BEGIN
    FOR expected IN SELECT * FROM (VALUES
        ('Crunches', 'Crunches', 'Скручування'),
        ('Sit-Up', 'Sit-Up', 'Підйоми тулуба'),
        ('Hammer_Curls', 'Hammer Curls', 'Молоткові згинання рук з гантелями'),
        ('Barbell_Glute_Bridge', 'Barbell Glute Bridge', 'Сідничний міст зі штангою на підлозі'),
        ('Romanian_Deadlift', 'Romanian Deadlift', 'Румунська тяга'),
        ('Chin-Up', 'Chin-Up', 'Підтягування зворотним хватом'),
        ('One_Leg_Barbell_Squat', 'One Leg Barbell Squat', 'Болгарські присідання зі штангою'),
        ('Skating', 'Skating', 'Катання на роликових ковзанах')
    ) names(key, english_name, ukrainian_name)
    LOOP
        IF NOT EXISTS (
            SELECT 1 FROM public.dict_exercise d WHERE d.key = expected.key
              AND d.name->>'en' = expected.english_name AND d.name->>'uk' = expected.ukrainian_name
        ) THEN
            RAISE EXCEPTION 'Unexpected English or Ukrainian name for %', expected.key;
        END IF;
        IF NOT EXISTS (
            SELECT 1 FROM public.search_dict_exercises(expected.ukrainian_name, 0, 100) s
            WHERE s.key = expected.key AND s.score >= 400
        ) THEN
            RAISE EXCEPTION 'Ukrainian exact-name search failed for %', expected.key;
        END IF;
        IF NOT EXISTS (
            SELECT 1 FROM public.search_dict_exercises(expected.english_name, 0, 100) s
            WHERE s.key = expected.key AND s.score >= 400
        ) THEN
            RAISE EXCEPTION 'English exact-name search failed for %', expected.key;
        END IF;
    END LOOP;

    IF EXISTS (
        SELECT 1 FROM public.dict_exercise
        WHERE search_text IS DISTINCT FROM btrim(
            public.normalize_exercise_search(name->>'uk') || ' ' || public.normalize_exercise_search(name->>'en')
        ) OR search_vector IS DISTINCT FROM (
            setweight(to_tsvector('pg_catalog.simple', search_text), 'A')
            || setweight(to_tsvector('pg_catalog.english', public.normalize_exercise_search(name->>'en')), 'A')
            || setweight(to_tsvector('pg_catalog.simple', public.normalize_exercise_search(equipment)), 'B')
            || setweight(to_tsvector('pg_catalog.english', public.normalize_exercise_search(equipment)), 'B')
        )
    ) THEN
        RAISE EXCEPTION 'Stale bilingual search data remains';
    END IF;
    RAISE NOTICE 'Ukrainian names and bilingual exercise search verified';
END;
$verify$;
