begin;

alter table public.workout_session drop constraint uq_workout_session_schedule_scheduled_at;
alter table public.workout_session drop column workout_schedule_id;

commit;
