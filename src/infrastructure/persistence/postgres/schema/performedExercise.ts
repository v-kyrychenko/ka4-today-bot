import {bigint, bigserial, index, integer, numeric, pgTable, text} from 'drizzle-orm/pg-core';
import {coachExercise} from './coachExercise.js';
import {workoutSession} from './workoutSession.js';

export const performedExercise = pgTable('performed_exercise', {
    id: bigserial('id', {mode: 'number'}).primaryKey(),
    workout_session_id: bigint('workout_session_id', {mode: 'number'})
        .notNull()
        .references(() => workoutSession.id),
    coach_exercise_id: bigint('coach_exercise_id', {mode: 'number'})
        .notNull()
        .references(() => coachExercise.id),
    sets: integer('sets').notNull(),
    reps: integer('reps').notNull(),
    weight: numeric('weight'),
    coach_notes: text('coach_notes'),
}, (table) => [
    index('idx_performed_exercise_workout_session_id').on(table.workout_session_id),
    index('idx_performed_exercise_coach_exercise_id').on(table.coach_exercise_id),
]);
