BEGIN;
SET LOCAL lock_timeout = '5s';

ALTER TABLE public.dict_exercise ADD COLUMN video_url text;

CREATE TABLE public.coach_exercise (
    id bigserial PRIMARY KEY,
    name jsonb NOT NULL,
    system_exercise_id bigint REFERENCES public.dict_exercise(id) ON DELETE RESTRICT,
    coach_id bigint NOT NULL REFERENCES public.coach(id) ON DELETE RESTRICT,
    level varchar(20) NOT NULL,
    category varchar(60) NOT NULL,
    force varchar(20) NOT NULL,
    mechanic varchar(20) NOT NULL,
    equipment varchar(60),
    primary_muscles jsonb NOT NULL,
    secondary_muscles jsonb,
    instructions jsonb NOT NULL,
    images jsonb,
    video_url text,
    search_text text NOT NULL,
    search_vector tsvector NOT NULL,
    CONSTRAINT coach_exercise_localized_name_check CHECK (
        (jsonb_typeof(name) = 'object'
        AND jsonb_typeof(name->'en') = 'string' AND btrim(name->>'en') <> ''
        AND (NOT (name ? 'uk') OR (jsonb_typeof(name->'uk') = 'string' AND btrim(name->>'uk') <> ''))
        AND NOT (name ? 'ua')) IS TRUE
    )
);

-- Both tables expose the same name, equipment and maintained search columns.
CREATE TRIGGER trg_coach_exercise_fill_search_text
BEFORE INSERT OR UPDATE OF name, equipment, search_text, search_vector ON public.coach_exercise
FOR EACH ROW EXECUTE FUNCTION public.dict_exercise_fill_bilingual_search();

CREATE INDEX idx_coach_exercise_coach_id ON public.coach_exercise(coach_id);
CREATE INDEX idx_coach_exercise_bilingual_search_vector ON public.coach_exercise USING gin(search_vector);
CREATE INDEX idx_coach_exercise_bilingual_search_text
    ON public.coach_exercise USING gin(search_text public.gin_trgm_ops);

CREATE FUNCTION public.prepare_exercise_search(p_query text, p_page integer, p_page_size integer)
RETURNS TABLE(normalized text, ts_query tsquery, pattern text)
LANGUAGE plpgsql IMMUTABLE PARALLEL SAFE AS $$
BEGIN
    IF p_query IS NULL OR public.normalize_exercise_search(p_query) = '' THEN
        RAISE EXCEPTION 'p_query must not be empty';
    END IF;
    IF p_page IS NULL OR p_page < 0 THEN
        RAISE EXCEPTION 'p_page must be greater than or equal to 0';
    END IF;
    IF p_page_size IS NULL OR p_page_size < 1 OR p_page_size > 100 THEN
        RAISE EXCEPTION 'p_page_size must be between 1 and 100';
    END IF;

    RETURN QUERY
    SELECT n.normalized,
        plainto_tsquery('pg_catalog.simple', n.normalized)
            || plainto_tsquery('pg_catalog.english', n.normalized),
        '%' || replace(replace(replace(n.normalized, '\', '\\'), '%', '\%'), '_', '\_') || '%'
    FROM (SELECT public.normalize_exercise_search(p_query) AS normalized) n;
END;
$$;

CREATE FUNCTION public.exercise_search_score(p_name jsonb, p_vector tsvector, p_normalized text, p_ts_query tsquery)
RETURNS double precision LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
    SELECT (max(
        CASE
            WHEN n.normalized_name = p_normalized THEN 400
            WHEN starts_with(n.normalized_name, p_normalized) THEN 300
            WHEN strpos(' ' || n.normalized_name, ' ' || p_normalized) > 0 THEN 200
            WHEN public.strict_word_similarity(n.normalized_name, p_normalized) >= 0.999 THEN 100
            ELSE 0
        END
        + greatest(
            public.strict_word_similarity(p_normalized, n.normalized_name),
            public.strict_word_similarity(n.normalized_name, p_normalized)
        )
    ) + least(10 * ts_rank_cd(p_vector, p_ts_query), 10))::double precision
    FROM (VALUES
        (public.normalize_exercise_search(p_name->>'en')),
        (public.normalize_exercise_search(p_name->>'uk'))
    ) n(normalized_name);
$$;

-- CREATE OR REPLACE retains the dictionary function's signature, owner and grants.
CREATE OR REPLACE FUNCTION public.search_dict_exercises(
    p_query text, p_page integer DEFAULT 0, p_page_size integer DEFAULT 20
)
RETURNS TABLE (
    id bigint, key text, name jsonb, level text, category text, force text, mechanic text,
    equipment text, primary_muscles jsonb, secondary_muscles jsonb, instructions jsonb, images jsonb,
    search_text text, search_vector tsvector, score double precision, total_count bigint
)
LANGUAGE plpgsql STABLE AS $$
BEGIN
    RETURN QUERY
    WITH q AS (
        SELECT * FROM public.prepare_exercise_search(p_query, p_page, p_page_size)
    ), scored AS (
        SELECT d.*, public.exercise_search_score(d.name, d.search_vector, q.normalized, q.ts_query) AS relevance
        FROM public.dict_exercise d CROSS JOIN q
        WHERE d.search_vector @@ q.ts_query
           OR q.normalized <<% d.search_text
           OR q.normalized %>> d.search_text
           OR d.search_text LIKE q.pattern ESCAPE '\'
    )
    SELECT s.id, s.key::text, s.name, s.level::text, s.category::text, s.force::text, s.mechanic::text,
        s.equipment::text, s.primary_muscles, s.secondary_muscles, s.instructions, s.images,
        s.search_text, s.search_vector, s.relevance, count(*) OVER ()
    FROM scored s
    ORDER BY s.relevance DESC, s.id
    LIMIT p_page_size OFFSET p_page::bigint * p_page_size;
END;
$$;

CREATE FUNCTION public.search_coach_exercises(
    p_coach_id bigint, p_query text, p_page integer DEFAULT 0, p_page_size integer DEFAULT 20
)
RETURNS TABLE (
    id bigint, system_exercise_id bigint, coach_id bigint, name jsonb, level text, category text,
    force text, mechanic text, equipment text, primary_muscles jsonb, secondary_muscles jsonb,
    instructions jsonb, images jsonb, video_url text, score double precision, total_count bigint
)
LANGUAGE plpgsql STABLE AS $$
BEGIN
    IF p_coach_id IS NULL OR p_coach_id < 1 THEN
        RAISE EXCEPTION 'p_coach_id must be positive';
    END IF;

    RETURN QUERY
    WITH q AS (
        SELECT * FROM public.prepare_exercise_search(p_query, p_page, p_page_size)
    ), scored AS (
        SELECT c.*, public.exercise_search_score(c.name, c.search_vector, q.normalized, q.ts_query) AS relevance
        FROM public.coach_exercise c CROSS JOIN q
        WHERE c.coach_id = p_coach_id
          AND (c.search_vector @@ q.ts_query
            OR q.normalized <<% c.search_text
            OR q.normalized %>> c.search_text
            OR c.search_text LIKE q.pattern ESCAPE '\')
    )
    SELECT s.id, s.system_exercise_id, s.coach_id, s.name, s.level::text, s.category::text,
        s.force::text, s.mechanic::text, s.equipment::text, s.primary_muscles, s.secondary_muscles,
        s.instructions, s.images, s.video_url, s.relevance, count(*) OVER ()
    FROM scored s
    ORDER BY s.relevance DESC, s.id
    LIMIT p_page_size OFFSET p_page::bigint * p_page_size;
END;
$$;

-- Match the dictionary search's existing EXECUTE policy for coach search.
DO $$
DECLARE
    permission record;
    original_owner text;
BEGIN
    FOR permission IN
        SELECT a.grantee FROM pg_proc p
        CROSS JOIN LATERAL aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
        WHERE p.oid = 'public.search_coach_exercises(bigint,text,integer,integer)'::regprocedure
    LOOP
        EXECUTE format('REVOKE ALL ON FUNCTION public.search_coach_exercises(bigint,text,integer,integer) FROM %s',
            CASE WHEN permission.grantee = 0 THEN 'PUBLIC' ELSE quote_ident(pg_get_userbyid(permission.grantee)) END);
    END LOOP;
    FOR permission IN
        SELECT a.* FROM pg_proc p
        CROSS JOIN LATERAL aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
        WHERE p.oid = 'public.search_dict_exercises(text,integer,integer)'::regprocedure
    LOOP
        EXECUTE format('GRANT EXECUTE ON FUNCTION public.search_coach_exercises(bigint,text,integer,integer) TO %s%s',
            CASE WHEN permission.grantee = 0 THEN 'PUBLIC' ELSE quote_ident(pg_get_userbyid(permission.grantee)) END,
            CASE WHEN permission.is_grantable THEN ' WITH GRANT OPTION' ELSE '' END);
    END LOOP;
    SELECT pg_get_userbyid(proowner) INTO original_owner FROM pg_proc
    WHERE oid = 'public.search_dict_exercises(text,integer,integer)'::regprocedure;
    EXECUTE format('ALTER FUNCTION public.search_coach_exercises(bigint,text,integer,integer) OWNER TO %I', original_owner);
END;
$$;

COMMIT;
