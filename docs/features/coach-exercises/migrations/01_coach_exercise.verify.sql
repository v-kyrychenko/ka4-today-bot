-- Synthetic rows and changes are rolled back, including when run through a single Tabularis DO statement.
DO $verify$
DECLARE
    first_coach bigint := 9007199000001;
    second_coach bigint := 9007199000002;
    system_id bigint;
    first_exercise bigint := 9007199000011;
    second_exercise bigint := 9007199000012;
    other_exercise bigint := 9007199000013;
    found_count bigint;
    query_text text;
BEGIN
    BEGIN
        INSERT INTO public.coach(id, sub, first_name, last_name) VALUES
            (first_coach, '__coach_search_verify_a__', 'Verify', 'A'),
            (second_coach, '__coach_search_verify_b__', 'Verify', 'B');

        SELECT id INTO system_id FROM public.dict_exercise ORDER BY id LIMIT 1;
        IF system_id IS NULL THEN RAISE EXCEPTION 'An existing dictionary exercise is required'; END IF;

        INSERT INTO public.coach_exercise(
            id, coach_id, system_exercise_id, name, level, category, force, mechanic,
            equipment, primary_muscles, instructions, video_url
        ) VALUES
            (first_exercise, first_coach, system_id,
                '{"en":"Coach Verification Press","uk":"Перевірочний жим тренера"}',
                'beginner', 'strength', 'push', 'compound', 'barbell', '["chest"]',
                '{"en":["Push"]}', 'https://example.com/press'),
            (second_exercise, first_coach, NULL,
                '{"en":"Coach Verification Press Incline","uk":"Перевірочний жим тренера під нахилом"}',
                'beginner', 'strength', 'push', 'compound', NULL, '["chest"]', '{"en":["Push"]}', NULL),
            (other_exercise, second_coach, system_id,
                '{"en":"Coach Verification Press","uk":"Перевірочний жим тренера"}',
                'beginner', 'strength', 'push', 'compound', NULL, '["chest"]', '{"en":["Push"]}', NULL);

        FOREACH query_text IN ARRAY ARRAY['Coach Verification Press', 'Перевірочний жим тренера'] LOOP
            SELECT count(*) INTO found_count
            FROM public.search_coach_exercises(first_coach, query_text, 0, 100) s
            WHERE s.coach_id = first_coach AND s.total_count = 2;
            IF found_count <> 2 THEN RAISE EXCEPTION 'Coach isolation or bilingual count failed'; END IF;

            IF (SELECT s.id FROM public.search_coach_exercises(first_coach, query_text, 0, 1) s)
                IS DISTINCT FROM first_exercise THEN
                RAISE EXCEPTION 'Exact exercise must rank ahead of prefix matches';
            END IF;

            IF (SELECT s.id FROM public.search_coach_exercises(first_coach, query_text, 1, 1) s)
                IS DISTINCT FROM second_exercise THEN
                RAISE EXCEPTION 'Second page failed';
            END IF;
        END LOOP;

        SELECT count(*) INTO found_count
        FROM public.search_coach_exercises(second_coach, 'Coach Verification Press', 0, 100) s
        WHERE s.id = other_exercise AND s.total_count = 1;
        IF found_count <> 1 THEN RAISE EXCEPTION 'Other coach search leaked results or counts'; END IF;

        IF EXISTS (SELECT 1 FROM public.search_coach_exercises(first_coach, 'Coach Verification Press', 100, 1))
           OR EXISTS (SELECT 1 FROM public.search_coach_exercises(first_coach, 'zzzznonexistentverificationzzzz', 0, 10))
           OR EXISTS (SELECT 1 FROM public.search_coach_exercises(9007199000099, 'Coach Verification Press', 0, 10)) THEN
            RAISE EXCEPTION 'Expected empty search results';
        END IF;

        IF NOT EXISTS (
            SELECT 1 FROM public.search_coach_exercises(first_coach, 'Coach Verification Press Incline', 0, 10) s
            WHERE s.id = second_exercise AND s.system_exercise_id IS NULL
              AND s.images IS NULL AND s.video_url IS NULL
        ) THEN RAISE EXCEPTION 'Custom exercise or nullable media failed'; END IF;

        UPDATE public.coach_exercise
        SET name = '{"en":"Verification Replacement","uk":"Перевірочна заміна"}', equipment = 'verificationequipment'
        WHERE id = first_exercise;
        IF NOT EXISTS (
            SELECT 1 FROM public.search_coach_exercises(first_coach, 'Перевірочна заміна', 0, 10) s
            WHERE s.id = first_exercise
        ) THEN RAISE EXCEPTION 'Shared name-update trigger failed'; END IF;

        IF NOT EXISTS (
            SELECT 1 FROM public.search_coach_exercises(first_coach, 'verificationequipment', 0, 10) s
            WHERE s.id = first_exercise
        ) THEN RAISE EXCEPTION 'Shared equipment-update trigger failed'; END IF;

        BEGIN
            UPDATE public.coach_exercise SET coach_id = 9007199000099 WHERE id = first_exercise;
            RAISE EXCEPTION 'Invalid coach foreign key accepted';
        EXCEPTION WHEN foreign_key_violation OR restrict_violation THEN NULL;
        END;
        BEGIN
            UPDATE public.coach_exercise SET system_exercise_id = 9007199000099 WHERE id = first_exercise;
            RAISE EXCEPTION 'Invalid system exercise foreign key accepted';
        EXCEPTION WHEN foreign_key_violation OR restrict_violation THEN NULL;
        END;
        SELECT count(*) INTO found_count FROM pg_constraint
        WHERE conrelid = 'public.coach_exercise'::regclass
          AND contype = 'f' AND confdeltype = 'r'
          AND confrelid IN ('public.coach'::regclass, 'public.dict_exercise'::regclass);
        IF found_count <> 2 THEN RAISE EXCEPTION 'Expected restrictive foreign keys'; END IF;

        RAISE EXCEPTION USING ERRCODE = 'ZX001', MESSAGE = 'Rollback successful verification fixtures';
    EXCEPTION WHEN SQLSTATE 'ZX001' THEN
        RAISE NOTICE 'Coach exercise verification passed; all fixtures rolled back';
    END;
END;
$verify$;
