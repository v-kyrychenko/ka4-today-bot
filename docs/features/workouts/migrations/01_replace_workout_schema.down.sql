-- Schema-only rollback: removes new workout data and restores EMPTY legacy tables.
-- Cannot recover legacy rows discarded by the up migration.
-- No CASCADE: unexpected dependencies must stop the rollback.
begin;

drop table public.performed_exercise;
drop table public.planned_exercise;
drop table public.workout_session;
drop table public.workout_schedule;

create table public.workout (
    id bigserial primary key,
    plan jsonb not null
);

create table public.workout_schedule (
    id bigserial primary key,
    client_id bigint not null,
    day_of_week varchar(5) not null,
    workout_id bigint not null,
    dict_prompt_id bigint not null,
    constraint fkworkout_sc55190 foreign key (client_id) references public.client(id),
    constraint fkworkout_sc134251 foreign key (workout_id) references public.workout(id),
    constraint fkworkout_sc841428 foreign key (dict_prompt_id) references public.dict_prompt(id)
);

create table public.workout_log_session (
    id bigserial primary key,
    client_id bigint not null references public.client(id),
    session_day date not null,
    started_at timestamp without time zone not null,
    ended_at timestamp without time zone,
    end_reason varchar(20)
);

create index idx_workout_log_session_client_id
    on public.workout_log_session (client_id);

create unique index uq_workout_log_session_open_client
    on public.workout_log_session (client_id)
    where ended_at is null;

create table public.workout_log_entry (
    id bigserial primary key,
    session_id bigint not null references public.workout_log_session(id),
    dict_exercise_id bigint references public.dict_exercise(id),
    raw_description text not null,
    reps integer,
    sets integer,
    weight numeric(5, 1),
    created_at timestamp without time zone not null
);

create index idx_workout_log_entry_session_id
    on public.workout_log_entry (session_id);

create index idx_workout_log_entry_dict_exercise_id
    on public.workout_log_entry (dict_exercise_id);

commit;
