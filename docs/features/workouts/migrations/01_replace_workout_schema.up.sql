-- Target: docs/ka4-today.drawio, workout tables.
-- Run once. Legacy workout data is intentionally discarded, including schedules.
-- Existing application workout queries must be updated before using this schema.
-- No CASCADE: unexpected dependencies must stop the transaction.
-- Prerequisite: public.coach_exercise from the coach-exercise catalog SQL must already exist.
begin;

drop table public.workout_log_entry;
drop table public.workout_log_session;
drop table public.workout_schedule;
drop table public.workout;

create table public.workout_schedule (
    id bigserial primary key,
    client_id bigint not null references public.client(id),
    day_of_week varchar(5) not null,
    start_time time without time zone not null,
    tags text[] not null,
    constraint uq_workout_schedule_client_id_day_of_week unique (client_id, day_of_week)
);

create index idx_workout_schedule_tags
    on public.workout_schedule using gin (tags);

create table public.workout_session (
    id bigserial primary key,
    coach_id bigint not null references public.coach(id),
    client_id bigint not null references public.client(id),
    scheduled_at timestamp without time zone not null,
    status varchar(20) not null,
    coach_notes text,
    tags text[] not null
);

create index idx_workout_session_client_id_scheduled_at
    on public.workout_session (client_id, scheduled_at);

create index idx_workout_session_coach_id_scheduled_at
    on public.workout_session (coach_id, scheduled_at);

create index idx_workout_session_tags
    on public.workout_session using gin (tags);

create table public.planned_exercise (
    id bigserial primary key,
    workout_session_id bigint not null references public.workout_session(id),
    coach_exercise_id bigint not null references public.coach_exercise(id),
    position integer not null,
    target_sets integer not null,
    target_reps integer not null,
    target_weight decimal,
    coach_notes text
);

create index idx_planned_exercise_workout_session_id_position
    on public.planned_exercise (workout_session_id, position);

create index idx_planned_exercise_coach_exercise_id
    on public.planned_exercise (coach_exercise_id);

create table public.performed_exercise (
    id bigserial primary key,
    workout_session_id bigint not null references public.workout_session(id),
    dict_exercise_id bigint not null references public.dict_exercise(id),
    sets integer not null,
    reps integer not null,
    weight decimal,
    coach_notes text
);

create index idx_performed_exercise_workout_session_id
    on public.performed_exercise (workout_session_id);

create index idx_performed_exercise_dict_exercise_id
    on public.performed_exercise (dict_exercise_id);

commit;
