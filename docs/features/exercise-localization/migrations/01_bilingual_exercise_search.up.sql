-- Run after promoting the localized catalog to public.dict_exercise.
-- Keep dict_exercise_legacy until verification and any rollback are complete.
BEGIN;

SET LOCAL lock_timeout = '5s';

LOCK TABLE public.dict_exercise, public.dict_exercise_legacy IN SHARE ROW EXCLUSIVE MODE;

DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM public.dict_exercise_legacy l
        LEFT JOIN public.dict_exercise d ON d.key = l.key
        WHERE d.id IS NULL OR d.id <> l.id
    ) THEN
        RAISE EXCEPTION 'Catalog IDs must match by key before moving workout references';
    END IF;

    IF EXISTS (
        SELECT 1 FROM public.dict_exercise
        WHERE name ? 'ua' AND name ? 'uk' AND name->'ua' <> name->'uk'
           OR instructions ? 'ua' AND instructions ? 'uk' AND instructions->'ua' <> instructions->'uk'
    ) THEN
        RAISE EXCEPTION 'Conflicting ua and uk translations require manual review';
    END IF;
END;
$$;

-- The previous trigger uses the legacy text-name contract and cannot run during this backfill.
DROP TRIGGER trg_dict_exercise_fill_search_text ON public.dict_exercise;

UPDATE public.dict_exercise
SET name = CASE WHEN name ? 'ua' THEN (name - 'ua') || jsonb_build_object('uk', name->'ua') ELSE name END,
    instructions = CASE WHEN instructions ? 'ua'
        THEN (instructions - 'ua') || jsonb_build_object('uk', instructions->'ua') ELSE instructions END;

ALTER TABLE public.dict_exercise
    ADD CONSTRAINT dict_exercise_localized_name_check CHECK (
        (jsonb_typeof(name) = 'object'
        AND jsonb_typeof(name->'en') = 'string' AND btrim(name->>'en') <> ''
        AND jsonb_typeof(name->'uk') = 'string' AND btrim(name->>'uk') <> ''
        AND NOT (name ? 'ua')) IS TRUE
    ),
    ADD COLUMN search_vector tsvector;

-- Preserve Ukrainian letters; normalize apostrophe variants and whitespace identically for queries and names.
CREATE FUNCTION public.normalize_exercise_search(p_text text)
RETURNS text LANGUAGE sql IMMUTABLE PARALLEL SAFE
RETURN lower(btrim(regexp_replace(translate(coalesce(p_text, ''), chr(39) || '’ʼ‘', ''), '\s+', ' ', 'g')));

CREATE FUNCTION public.dict_exercise_fill_bilingual_search()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
    english_name text := public.normalize_exercise_search(NEW.name->>'en');
    ukrainian_name text := public.normalize_exercise_search(NEW.name->>'uk');
    equipment_name text := public.normalize_exercise_search(NEW.equipment);
BEGIN
    NEW.search_text := btrim(ukrainian_name || ' ' || english_name);
    NEW.search_vector :=
        setweight(to_tsvector('pg_catalog.simple', NEW.search_text), 'A')
        || setweight(to_tsvector('pg_catalog.english', english_name), 'A')
        || setweight(to_tsvector('pg_catalog.simple', equipment_name), 'B')
        || setweight(to_tsvector('pg_catalog.english', equipment_name), 'B');
    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_dict_exercise_fill_search_text
BEFORE INSERT OR UPDATE OF name, equipment, search_text, search_vector ON public.dict_exercise
FOR EACH ROW EXECUTE FUNCTION public.dict_exercise_fill_bilingual_search();

UPDATE public.dict_exercise SET name = name;
ALTER TABLE public.dict_exercise ALTER COLUMN search_vector SET NOT NULL;

CREATE INDEX idx_dict_exercise_bilingual_search_vector ON public.dict_exercise USING gin (search_vector);
CREATE INDEX idx_dict_exercise_bilingual_search_text ON public.dict_exercise USING gin (search_text public.gin_trgm_ops);

-- Preserve the actual database definition, owner, and grants for rollback.
-- Existing SQL dependencies must be reviewed rather than silently retaining the old contract.
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM pg_depend
        WHERE refclassid = 'pg_proc'::regclass
          AND refobjid = 'public.search_dict_exercises(text,integer,integer)'::regprocedure
          AND deptype = 'n'
    ) THEN
        RAISE EXCEPTION 'Review SQL dependencies on search_dict_exercises before changing its return type';
    END IF;
END;
$$;

ALTER FUNCTION public.search_dict_exercises(text, integer, integer) RENAME TO search_dict_exercises_before_bilingual;

CREATE FUNCTION public.search_dict_exercises(p_query text, p_page integer DEFAULT 0, p_page_size integer DEFAULT 20)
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

-- Preserve the original function's EXECUTE access and owner after changing its return contract.
DO $$
DECLARE
    permission record;
    original_owner text;
BEGIN
    FOR permission IN
        SELECT a.grantee FROM pg_proc p
        CROSS JOIN LATERAL aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
        WHERE p.oid = 'public.search_dict_exercises(text,integer,integer)'::regprocedure
    LOOP
        EXECUTE format('REVOKE ALL ON FUNCTION public.search_dict_exercises(text,integer,integer) FROM %s',
            CASE WHEN permission.grantee = 0 THEN 'PUBLIC' ELSE quote_ident(pg_get_userbyid(permission.grantee)) END);
    END LOOP;
    FOR permission IN
        SELECT a.* FROM pg_proc p
        CROSS JOIN LATERAL aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
        WHERE p.oid = 'public.search_dict_exercises_before_bilingual(text,integer,integer)'::regprocedure
    LOOP
        EXECUTE format('GRANT EXECUTE ON FUNCTION public.search_dict_exercises(text,integer,integer) TO %s%s',
            CASE WHEN permission.grantee = 0 THEN 'PUBLIC' ELSE quote_ident(pg_get_userbyid(permission.grantee)) END,
            CASE WHEN permission.is_grantable THEN ' WITH GRANT OPTION' ELSE '' END);
    END LOOP;
    SELECT pg_get_userbyid(proowner) INTO original_owner FROM pg_proc
    WHERE oid = 'public.search_dict_exercises_before_bilingual(text,integer,integer)'::regprocedure;
    EXECUTE format('ALTER FUNCTION public.search_dict_exercises(text,integer,integer) OWNER TO %I', original_owner);
END;
$$;

-- Repoint existing single-column catalog references without changing their IDs or delete/update policies.
DO $$
DECLARE
    reference record;
BEGIN
    FOR reference IN
        SELECT conrelid::regclass AS relation, conname, pg_get_constraintdef(oid) AS definition
        FROM pg_constraint WHERE contype = 'f' AND confrelid = 'public.dict_exercise_legacy'::regclass
    LOOP
        EXECUTE format('ALTER TABLE %s DROP CONSTRAINT %I', reference.relation, reference.conname);
        EXECUTE format('ALTER TABLE %s ADD CONSTRAINT %I %s', reference.relation, reference.conname,
            replace(replace(reference.definition,
                'REFERENCES public.dict_exercise_legacy(', 'REFERENCES public.dict_exercise('),
                'REFERENCES dict_exercise_legacy(', 'REFERENCES public.dict_exercise('));
    END LOOP;
END;
$$;

ANALYZE public.dict_exercise;
COMMIT;
