-- Runs assertions against the real search function. Fixture writes always roll back inside a subtransaction.
DO $verify$
DECLARE
    fixture_id bigint := -900000001;
    query_text text;
    match_count integer;
    rejected boolean := false;
BEGIN
    BEGIN
        INSERT INTO public.dict_exercise (
            id, key, name, level, category, force, mechanic, equipment,
            primary_muscles, secondary_muscles, instructions, images
        ) VALUES (
            fixture_id, '__bilingual_search_verification__',
            '{"en":"Bilingual Verification Press","uk":"Двомовна перевірка м’язів"}',
            'beginner', 'strength', 'push', 'compound', 'barbell',
            '["chest"]', '[]', '{"en":"Push","uk":"Виконайте жим"}', '[]'
        );

        FOR query_text IN SELECT q FROM (VALUES
            ('Bilingual Verification Press'), ('Двомовна перевірка м’язів'),
            ('  ДВОМОВНА   ПЕРЕВІРКА М’ЯЗІВ  '), ('двомовна перевірка м''язів'),
            ('двомовна перевірка мʼязів'), ('bilingual veri'), ('двомовна перевірк'),
            ('двомовна verification'), ('bilingual verificaton press')
        ) queries(q)
        LOOP
            SELECT count(*) INTO match_count FROM public.search_dict_exercises(query_text, 0, 100)
            WHERE id = fixture_id;
            IF match_count <> 1 THEN
                RAISE EXCEPTION 'Expected one fixture match for %, got %', query_text, match_count;
            END IF;
        END LOOP;

        IF NOT EXISTS (
            SELECT 1 FROM public.search_dict_exercises('Двомовна перевірка м’язів', 0, 1)
            WHERE id = fixture_id AND score >= 400 AND total_count >= 1
        ) THEN
            RAISE EXCEPTION 'Exact Ukrainian name must rank first';
        END IF;
        IF NOT EXISTS (
            SELECT 1 FROM public.search_dict_exercises('Bilingual Verification Press', 0, 1)
            WHERE id = fixture_id AND score >= 400
        ) THEN
            RAISE EXCEPTION 'Exact English name must rank first';
        END IF;
        IF EXISTS (SELECT 1 FROM public.search_dict_exercises('zzzznonexistentverificationzzzz', 0, 3)) THEN
            RAISE EXCEPTION 'Unrelated query must return no results';
        END IF;
        IF EXISTS (SELECT 1 FROM public.search_dict_exercises('Bilingual Verification Press', 100000, 3)) THEN
            RAISE EXCEPTION 'Page beyond the result set must be empty';
        END IF;

        UPDATE public.dict_exercise
        SET name = jsonb_set(name, '{uk}', '"Оновлена перевірка м’язів"'), equipment = 'verificationequipment'
        WHERE id = fixture_id;
        IF NOT EXISTS (
            SELECT 1 FROM public.dict_exercise
            WHERE id = fixture_id AND search_text LIKE '%оновлена%'
              AND search_text NOT LIKE '%двомовна%'
              AND search_vector @@ plainto_tsquery('pg_catalog.simple', 'verificationequipment')
        ) THEN
            RAISE EXCEPTION 'Name/equipment update did not refresh search data';
        END IF;
        BEGIN
            UPDATE public.dict_exercise SET name = '{"en":"Invalid name"}' WHERE id = fixture_id;
        EXCEPTION WHEN check_violation THEN
            rejected := true;
        END;
        IF NOT rejected THEN
            RAISE EXCEPTION 'Missing Ukrainian name should violate the localized-name constraint';
        END IF;

        RAISE SQLSTATE 'ZV001' USING MESSAGE = 'Verification completed';
    EXCEPTION WHEN SQLSTATE 'ZV001' THEN
        RAISE NOTICE 'Bilingual exercise search assertions passed; fixture changes rolled back';
    END;
END;
$verify$;
