-- Read-only inspection. Run against ka4-today before preparing an application cutover.
select table_name, column_name, data_type, character_maximum_length,
       numeric_precision, numeric_scale, is_nullable, column_default
from information_schema.columns
where table_schema = 'public'
  and table_name in (
      'workout_schedule', 'workout', 'workout_log_session', 'workout_log_entry',
      'workout_session', 'planned_exercise', 'performed_exercise'
  )
order by table_name, ordinal_position;

select conrelid::regclass::text as table_name, conname, pg_get_constraintdef(oid) as definition
from pg_constraint
where connamespace = 'public'::regnamespace
  and contype in ('p', 'f', 'u', 'c')
  and (
      conrelid in (
          'public.workout_schedule'::regclass, 'public.workout'::regclass,
          'public.workout_log_session'::regclass, 'public.workout_log_entry'::regclass
      )
      or confrelid in (
          'public.workout_schedule'::regclass, 'public.workout'::regclass,
          'public.workout_log_session'::regclass, 'public.workout_log_entry'::regclass
      )
  )
order by table_name, conname;

select 'workout_schedule' as table_name, count(*) as row_count from public.workout_schedule
union all select 'workout', count(*) from public.workout
union all select 'workout_log_session', count(*) from public.workout_log_session
union all select 'workout_log_entry', count(*) from public.workout_log_entry;
