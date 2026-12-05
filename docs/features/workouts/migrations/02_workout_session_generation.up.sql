-- Prerequisite: 01_replace_workout_schema.up.sql, applied separately.
-- Existing sessions have no proven recurrence association and remain unlinked.
begin;

alter table public.workout_session
    add column workout_schedule_id bigint references public.workout_schedule(id) on delete set null;

alter table public.workout_session
    add constraint uq_workout_session_schedule_scheduled_at unique (workout_schedule_id, scheduled_at);

commit;
