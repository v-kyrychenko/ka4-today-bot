# Workout database changes

Draft SQL based on the `public` schema of **ka4-today local / ka4-today**, inspected through Tabularis MCP on 2026-12-05, and the workout section of [ka4-today.drawio](../../ka4-today.drawio).

These migration files are not applied automatically. The diagram remains outside this change.
Coach session generation targets the replacement schema plus migration 02 below.

## Verified current database

| Table | Columns relevant to this change | Observed rows |
| --- | --- | --- |
| `workout_schedule` | `id bigint`, `client_id bigint`, `day_of_week varchar(5)`, `workout_id bigint`, `dict_prompt_id bigint`; all NOT NULL | 1 |
| `workout` | `id bigint`, `plan jsonb`; both NOT NULL | 1 |
| `workout_log_session` | `id bigint`, `client_id bigint`, `session_day date`, `started_at timestamp` required; `ended_at timestamp`, `end_reason varchar(20)` nullable | 1 |
| `workout_log_entry` | `id bigint`, `session_id bigint`, `raw_description text`, `created_at timestamp` required; `dict_exercise_id bigint`, `reps integer`, `sets integer`, `weight numeric(5,1)` nullable | 1 |

IDs use sequences (`bigserial`). Schedule foreign keys reference `client`, `workout`, and `dict_prompt`; log entries reference log sessions and the exercise catalog. Foreign keys use NO ACTION for updates/deletes. The existing log-session partial unique index allows at most one row with `ended_at IS NULL` per client.

## Diagram target

| Table | Target fields |
| --- | --- |
| `workout_schedule` | `id`, `client_id`, `day_of_week varchar(5)`, `start_time time`, `tags text[]` |
| `workout_session` | `id`, `coach_id`, `client_id`, `scheduled_at timestamp`, `status varchar(20)`, nullable `coach_notes text`, `tags text[]` |
| `planned_exercise` | `id`, `workout_session_id`, `coach_exercise_id`, `position integer`, `target_sets integer`, `target_reps integer`, nullable `target_weight decimal`, nullable `coach_notes text` |
| `performed_exercise` | `id`, `workout_session_id`, `dict_exercise_id`, `sets integer`, `reps integer`, nullable `weight decimal`, nullable `coach_notes text` |

`performed_exercise` uses the corrected English spelling; the inspected diagram label was `performed_exersise`. No diagram edit is included.

The SQL interprets `N` markers as nullable and unmarked fields as required. It uses `bigserial` for primary keys, `bigint` for foreign keys, and unconstrained `decimal` where the diagram does not specify precision/scale. Timestamps and times have no timezone, as drawn. Foreign keys retain the existing NO ACTION convention. Supporting indexes cover client/coach scheduling, session exercise listing, and catalog foreign keys. No status values, weekday vocabulary, position uniqueness, or performance limits are invented as database constraints.

Each client can have only one schedule row per weekday. The named constraint `uq_workout_schedule_client_id_day_of_week` enforces `UNIQUE (client_id, day_of_week)`. Its backing index replaces the previous non-unique index on the same columns.

## Filtering by tags

Both `workout_schedule.tags` and `workout_session.tags` have GIN indexes. Use array containment for all requested tags, or overlap for any requested tag:

```sql
-- Contains both tags.
select * from public.workout_session
where tags @> array['Legs', 'Strength']::text[];

-- Contains at least one tag.
select * from public.workout_schedule
where tags && array['Legs', 'Strength']::text[];
```

These operators are supported by PostgreSQL's built-in [GIN array operator class](https://www.postgresql.org/docs/current/gin.html). Matching is exact and case-sensitive. Query parameters should be bound as `text[]`, for example `WHERE tags @> $1::text[]`. The planner chooses whether to use the index; small tables may still use a sequential scan. No column-type change or extension is needed. Dropping the tables in the down migration automatically removes these indexes.

## Prepared files

1. [preflight.sql](preflight.sql) reads columns, dependencies, and legacy row counts. It expects the inspected legacy tables to exist.
2. [01_replace_workout_schema.up.sql](migrations/01_replace_workout_schema.up.sql) drops `workout_log_entry`, `workout_log_session`, the old `workout_schedule`, and `workout`, in dependency order. It creates the four diagram tables with their required fields and foreign keys. Legacy data is not needed and is deliberately discarded, including existing schedule rows. The new tables start empty; no synthetic start times, status mappings, or catalog matches are generated.
3. [01_replace_workout_schema.down.sql](migrations/01_replace_workout_schema.down.sql) provides a schema-only rollback: it drops the four target tables and recreates empty legacy workout tables and indexes. It cannot recover discarded rows or original sequence positions.

For a fresh setup, create the [coach exercise catalog](../coach-exercises/README.md) before running the
workout replacement: planned exercises reference `coach_exercise`, while performed exercises retain
their dictionary reference. The original SQL is updated for greenfield use; no incremental migration
or existing-plan data conversion is supplied.

Run preflight before applying the up file once, only when separately choosing to change the database. The replacement is a single transaction, so a failure rolls back both drops and creates. The scripts use no CASCADE: unexpected dependencies stop the operation. They deliberately fail on missing source tables or existing target objects rather than silently accepting a different schema. This is a destructive schema replacement, not a data-preserving migration.

## Application cutover and model boundaries

The replacement makes `workout_schedule` match the diagram: `start_time` and `tags` are required, and `workout_id` and `dict_prompt_id` are removed. `dict_prompt` itself is retained. Client, coach, catalog, Telegram, and measurement tables are not changed.

Legacy Telegram application code needs a separate cutover before it can use the replacement schema. The scheduled-workout lookup in `src/modules/telegram/repository/tgUserRepository.ts` is disabled and returns no schedules. Workout-logging repositories and progress queries still reference the removed log tables. Active Telegram conversation JSON may retain legacy session IDs; handle those conversations during the application cutover. This SQL does not rewrite conversation state.

The glossary describes independent unscheduled sessions, optional catalog matches for performed exercises, recurrence provenance, and actual timing. The physical diagram does not represent those capabilities fully. This SQL follows the physical diagram: `scheduled_at` is required, performed exercises require catalog references and sets/reps, and there is no schedule-to-session foreign key, actual-time field, or raw-description field. It does not preserve the old logging behavior through compatibility tables or views.

## Session generation (migration 02)

After applying the replacement separately, apply `migrations/02_workout_session_generation.up.sql`.
It preserves existing sessions, adds nullable `workout_schedule_id` with `ON DELETE SET NULL`, and
enforces `UNIQUE (workout_schedule_id, scheduled_at)`. Existing sessions remain unlinked because their
recurrence cannot be reliably inferred. The down file removes only the association and its constraint;
it preserves sessions but loses their recurrence associations. It requires rolling back the generation
application before use. Neither migration has been run as part of this implementation.

The coach API now replaces the full week using an array; omitted weekdays are removed. New or changed
days generate future `NEW` sessions through the configured horizon in the same transaction. Only
future linked sessions with status `NEW` may be deleted during replanning. Other statuses, history,
exercises, and notes are preserved. Removing a recurrence detaches preserved sessions.

Daily generation at 08:00 uses `MAX(scheduled_at)` per recurrence, across all statuses. Conflict-safe
bulk inserts suppress duplicate schedule/start pairs. No read operation generates sessions.
Authenticated `POST /v1/workouts/generate` invokes the same use case for the authenticated coach's
clients only. It derives coach identity from the access token, requires no request body, and returns
`scheduleCount`, `insertedCount`, and `horizonDate` synchronously. Cron still processes all coaches.
`WORKOUT_GENERATION_HORIZON_DAYS` defaults to 14; the window includes remaining starts today through
the end of today + horizon days. Date calculations use `APP_TIMEZONE`, currently Europe/Kyiv;
timestamps store local wall-clock dates/times without converting them to UTC. Calendar arithmetic
preserves the recurrence's wall-clock time through daylight saving changes. This representation does
not distinguish the two instances of a repeated clock time or convert nonexistent clock times to instants.

**Legacy Telegram boundary:** workout logging and progress still depend on legacy workout/log tables.
The scheduled-workout lookup is already disabled. Mark these workflows as legacy until a separate
cutover is completed; the coach generator does not migrate their data or conversation state.
The coach-only `PUT /v1/workouts/{workoutId}/plan`
atomically replaces planned exercises and workout notes and changes `NEW` to `PLANNED`. It also
allows replacing an existing `PLANNED` plan; other statuses are protected. Exercise IDs reference the
authenticated coach's catalog. Weight maps to `target_weight`; there is no rest field.

## Validation

Initial verification of the replacement schema used read-only Tabularis inspection of column types,
nullability, sequences, foreign keys, indexes, and row counts. The original replacement and rollback
files were reviewed against those results and the diagram, but were not executed as part of that work.

For the plan endpoint, the **ka4-today local / ka4-today** development database was updated directly
on 2026-12-11. The change locked and verified the empty `planned_exercise` table before renaming its
exercise column, replacing the dictionary foreign key with the coach-exercise foreign key, and renaming
the supporting index in one transaction. Schema inspection confirmed the new column, foreign key, and
index afterward. No rows were converted and the original replacement SQL was not rerun. Endpoint
tests use a simulated PostgreSQL driver, including rollback and concurrent-save scenarios; this is
separate from live HTTP or PostgreSQL concurrency verification.
