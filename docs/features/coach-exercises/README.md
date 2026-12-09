# Coach exercise catalogs

`coach_exercise` stores independent exercise content owned by a coach. Its nullable bigint
`system_exercise_id` references `dict_exercise.id`; `NULL` represents a custom exercise. Both references
use restrictive deletion. Dictionary edits do not update coach copies. No catalog population, import,
or CRUD API is included: the new table starts empty.

## Search API

Authenticated `GET /v1/exercises?q=bench&lang=en&page=0&size=20` searches only rows belonging to the coach
resolved from the access token's subject. Query parameters cannot select a different coach.
An empty catalog returns `[]` and an `X-Total-Count: 0` header.

The endpoint accepts required `q`, zero-based `page` (default `0`), `size` (default `20`, maximum `100`),
and optional `lang=en|uk|ua`. It uses the shared list response: a raw JSON array and an `X-Total-Count` header.
English and Ukrainian matching is independent of display language. Omitted `lang` selects Ukrainian,
with English fallback. Results use the coach exercise ID, replace the previous `key` with nullable
numeric `systemExerciseId`, and add nullable `videoUrl`:

```json
[
  {
    "id": 123,
    "systemExerciseId": 44,
    "name": "Bench Press",
    "level": "beginner",
    "category": "strength",
    "force": "push",
    "mechanic": "compound",
    "equipment": "barbell",
    "primaryMuscles": ["chest"],
    "secondaryMuscles": [],
    "instructions": ["Push the bar upward"],
    "images": [],
    "videoUrl": null
  }
]
```

The example response has `X-Total-Count: 1`.

Search filtering, counts, and pagination all use the authenticated coach ID. An out-of-range page
still returns the full coach-scoped count in the header. Nullable image and secondary-muscle arrays become `[]`.

## Shared SQL and compatibility

- `normalize_exercise_search` normalizes names and search queries for both tables.
- Both tables attach `dict_exercise_fill_bilingual_search` to maintain search text and vectors.
- `prepare_exercise_search` shares query validation, normalization, tsquery creation, and literal substring escaping.
- `exercise_search_score` shares bilingual name ranking and full-text relevance.
- `search_coach_exercises(bigint,text,integer,integer)` applies ownership before scoring and counting.
- `search_dict_exercises(text,integer,integer)` retains its signature, return columns, owner, grants, and matching behavior.
  Telegram continues using it through the existing repository entrypoint. Dictionary `video_url` is not added to this
  existing function's result, preserving its contract.
- `search_dict_exercises_before_bilingual` remains an older localization rollback backup, with no application calls.

Matching predicates stay directly in each search function so PostgreSQL can use per-table GIN indexes.
The coach table also indexes `coach_id`. There is no dynamic table-name SQL or additional backup search function.

## Migration and verification

Apply after the existing [bilingual exercise migration](../exercise-localization/README.md).
Inspect the target connection first. Use the table/function owner or a migration role allowed to preserve ownership
and grants. Grant the application's database role `SELECT` on `coach_exercise` if it is not the owner;
search functions use invoker permissions, matching existing dictionary search.

```sh
psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 -f docs/features/coach-exercises/migrations/01_coach_exercise.up.sql
psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 -f docs/features/coach-exercises/migrations/01_coach_exercise.verify.sql
```

The up migration adds nullable dictionary `video_url`, creates the empty coach table, and installs shared SQL helpers.
Release the API change with this migration; the response ID now identifies a coach exercise rather than a dictionary row.
Tabularis can apply the complete up file in one statement by wrapping its contents, without outer `BEGIN`/`COMMIT`,
in `DO $apply$ BEGIN EXECUTE $migration$ ... $migration$; END $apply$;`.
The verify file is already a single statement: it rolls back synthetic coach/catalog data and tests bilingual ranking,
ownership and counts, pagination, custom exercises, the coach search-data trigger, and foreign keys. It only reads
an existing dictionary exercise for its reference; it never inserts, updates, or deletes dictionary content.
Compare dictionary search results before and after migration separately to confirm compatibility.

Rollback the application together with the database using `01_coach_exercise.down.sql`. The down migration restores
the previous bilingual dictionary search in place, removes the shared query/scoring helpers, and drops `coach_exercise`
and dictionary `video_url`. It discards any coach catalog and video URL data added after migration; export that data first
if rollback is needed. Neither migration uses `CASCADE`.

## Ukrainian coach instructions

Migration `02_uk_coach_exercise_instructions.up.sql` replaces the placeholder `instructions.uk` values for the
30 exercises belonging to coach `92233722` with natural Ukrainian translations. It removes the repeated
introductory filler and untranslated English, uses the established [exercise terminology](../exercise-localization/terminology.md),
and preserves all 145 instruction steps as newline-separated text. This is a content translation of the existing
English instructions, not a review of their training recommendations.

Only `coach_exercise.instructions.uk` changes. English instructions, other JSON locales, names, media URLs,
ownership, system references, and dictionary content are preserved. The migration checks each coach row ID,
system exercise ID, and the hashes of the expected English and previous Ukrainian text. It stops on conflicting edits
and is safe to reapply when the translations already match.

```sh
psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 -f docs/features/coach-exercises/migrations/02_uk_coach_exercise_instructions.up.sql
```

Use `02_uk_coach_exercise_instructions.down.sql` to restore the previous placeholder text if needed. Both files are
transactional and support the same Tabularis wrapper described above. The down migration also checks for conflicting
edits before restoring `instructions.uk`; other content remains intact. Apply these files only to the matching local
coach catalog, since the reviewed row identities are specific to this data setup.
