# Coach exercise localization

The [coach-owned catalog migration](../coach-exercises/README.md) switches the coach endpoint to `coach_exercise`
while reusing this bilingual search behavior. Dictionary search remains available to Telegram.

Authenticated coach `GET /v1/exercises` matches English and Ukrainian names regardless of display language. The endpoint accepts
`q`, zero-based `page`, `size`, and optional `lang=en|uk|ua`. The `ua` request alias selects Ukrainian; stored content uses `uk`.
Omitting `lang` uses the shared `DEFAULT_LANG = 'uk'`. Missing Ukrainian content falls back to English.

Example query: `?q=bench%20press&lang=uk&page=0&size=3`. Responses return a raw JSON array,
with string names and instruction arrays in the selected language. `X-Total-Count` is the full match count,
including when the requested page is empty. Localized instruction strings are split on
newlines at the persistence boundary; translated instruction arrays are also accepted.

Search combines `simple` bilingual full-text tokens, English stemming, substring matches, and trigram similarity.
Exact-name and prefix ranking compares each translation separately. Query normalization preserves Ukrainian letters
and normalizes case, whitespace, and apostrophe variants. Ukrainian stemming, transliteration, and synonym aliases
are outside this change. Match quality depends on the stored translations. Migration 02 replaces placeholder names with
researched Ukrainian exercise terminology; existing instruction translations are retained.

## Ukrainian exercise names

After migration 01, apply `migrations/02_uk_exercise_names.up.sql` to localize the catalog's Ukrainian names.
It reviews all 873 exercises and changes 849 names, preserving English names and all other exercise content.
See [terminology and research](terminology.md) for examples, sources, variant distinctions, and rollback instructions.

```sh
psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 -f docs/features/exercise-localization/migrations/02_uk_exercise_names.up.sql
psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 -f docs/features/exercise-localization/migrations/02_uk_exercise_names.verify.sql
```

## Applying the SQL

The migration targets the promoted localized `public.dict_exercise` (JSONB names and instructions) and
`public.dict_exercise_legacy` (original catalog). It does not perform the table promotion itself.
Both tables must exist, legacy exercise IDs must match by `key`, and the existing search function and trigger must exist.
The `pg_trgm` extension must be installed in `public`, as in the existing search implementation.
Run as the table/function owner or a migration role able to preserve the original function owner and grants.

Apply once, in a maintenance window coordinated with the application release, using a client that stops on errors:

```sh
psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 -f docs/features/exercise-localization/migrations/01_bilingual_exercise_search.up.sql
psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 -f docs/features/exercise-localization/migrations/01_bilingual_exercise_search.verify.sql
```

Alternatively, run the complete files in a SQL editor. The up/down files include their own transactions.
Tabularis MCP accepts one prepared statement per call: wrap the file body, excluding its outer `BEGIN`/`COMMIT`,
in `DO $apply$ BEGIN EXECUTE $migration$ ... $migration$; END $apply$;` when applying through MCP.

The migration locks both catalogs, backfills search data, builds two GIN indexes, validates localized names, and moves
existing foreign keys from the legacy catalog to the active catalog. It uses a five-second lock timeout and rolls back
on failure. A conflicting `ua`/`uk` translation or SQL dependency on the old search function stops the migration.
It preserves the original search function as `search_dict_exercises_before_bilingual`, including its owner and grants,
and copies EXECUTE access to the new function. Keep that function and the legacy table during the rollback window.
Application and SQL changes must ship together because the search function now returns JSONB names.

After applying, run the verification file, inspect real English/Ukrainian search results, and verify workout foreign keys.
The verification file checks real inserts, search, and name/equipment updates; its synthetic exercise always rolls back.
No production migration or application deployment is performed automatically.

## Rollback

```sh
psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 -f docs/features/exercise-localization/migrations/01_bilingual_exercise_search.down.sql
```

Roll back the application with the database. The down file restores the pre-migration localized table, `ua` keys,
legacy foreign keys, trigger, and original search function. That is the state after table promotion, including its
pre-existing search failure; it does not undo the user's earlier table rename. Reconcile exercises added after the
migration with the legacy catalog before rollback, otherwise its ID check stops the transaction.

Telegram [workoutLogging](../workout-logging/README.md) is deprecated. Only its shared-repository name-shape compatibility
is maintained; no Telegram localization or matching-policy changes are included.
