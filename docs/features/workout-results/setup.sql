-- Run only after checking whether an existing performed_exersise table must be renamed.
-- The Coach API reads this table; it does not write workout results.
CREATE TABLE IF NOT EXISTS performed_exercise (
    id bigserial PRIMARY KEY,
    workout_session_id bigint NOT NULL REFERENCES workout_session(id),
    coach_exercise_id bigint NOT NULL REFERENCES coach_exercise(id),
    sets integer NOT NULL,
    reps integer NOT NULL,
    weight numeric,
    coach_notes text
);

CREATE INDEX IF NOT EXISTS idx_performed_exercise_workout_session_id
    ON performed_exercise(workout_session_id);
