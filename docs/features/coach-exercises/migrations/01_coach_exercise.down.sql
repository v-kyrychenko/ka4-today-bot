BEGIN;
SET LOCAL lock_timeout = '5s';

CREATE OR REPLACE FUNCTION public.search_dict_exercises(p_query text, p_page integer DEFAULT 0, p_page_size integer DEFAULT 20)
RETURNS TABLE (
    id bigint, key text, name jsonb, level text, category text, force text, mechanic text,
    equipment text, primary_muscles jsonb, secondary_muscles jsonb, instructions jsonb, images jsonb,
    search_text text, search_vector tsvector, score double precision, total_count bigint
)
LANGUAGE plpgsql STABLE AS $$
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
    WITH input AS (
        SELECT public.normalize_exercise_search(p_query) AS normalized
    ), q AS (
        SELECT normalized,
            plainto_tsquery('pg_catalog.simple', normalized)
                || plainto_tsquery('pg_catalog.english', normalized) AS ts_query,
            '%' || replace(replace(replace(normalized, '\', '\\'), '%', '\%'), '_', '\_') || '%' AS pattern
        FROM input
    ), candidates AS (
        SELECT d.*, q.normalized, q.ts_query
        FROM public.dict_exercise d CROSS JOIN q
        WHERE d.search_vector @@ q.ts_query
           OR q.normalized <<% d.search_text
           OR q.normalized %>> d.search_text
           OR d.search_text LIKE q.pattern ESCAPE '\'
    ), ranked AS (
        SELECT c.*, best.name_score
        FROM candidates c
        CROSS JOIN LATERAL (
            SELECT max(
                CASE
                    WHEN n.normalized_name = c.normalized THEN 400
                    WHEN starts_with(n.normalized_name, c.normalized) THEN 300
                    WHEN strpos(' ' || n.normalized_name, ' ' || c.normalized) > 0 THEN 200
                    WHEN public.strict_word_similarity(n.normalized_name, c.normalized) >= 0.999 THEN 100
                    ELSE 0
                END
                + greatest(
                    public.strict_word_similarity(c.normalized, n.normalized_name),
                    public.strict_word_similarity(n.normalized_name, c.normalized)
                )
            ) AS name_score
            FROM (VALUES
                (public.normalize_exercise_search(c.name->>'en')),
                (public.normalize_exercise_search(c.name->>'uk'))
            ) n(normalized_name)
        ) best
    ), scored AS (
        SELECT r.*, (r.name_score + least(10 * ts_rank_cd(r.search_vector, r.ts_query), 10))::double precision AS relevance
        FROM ranked r
    )
    SELECT s.id, s.key::text, s.name, s.level::text, s.category::text, s.force::text, s.mechanic::text,
        s.equipment::text, s.primary_muscles, s.secondary_muscles, s.instructions, s.images,
        s.search_text, s.search_vector, s.relevance, count(*) OVER ()
    FROM scored s
    ORDER BY s.relevance DESC, s.id
    LIMIT p_page_size OFFSET p_page::bigint * p_page_size;
END;
$$;

DROP FUNCTION public.search_coach_exercises(bigint, text, integer, integer);
DROP TABLE public.coach_exercise;
ALTER TABLE public.dict_exercise DROP COLUMN video_url;
DROP FUNCTION public.exercise_search_score(jsonb, tsvector, text, tsquery);
DROP FUNCTION public.prepare_exercise_search(text, integer, integer);
COMMIT;
