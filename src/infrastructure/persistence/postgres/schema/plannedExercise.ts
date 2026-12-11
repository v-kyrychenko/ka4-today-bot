import {bigint, bigserial, index, integer, numeric, pgTable, text} from 'drizzle-orm/pg-core';
import {coachExercise} from './coachExercise.js';
import {workoutSession} from './workoutSession.js';

export const plannedExercise = pgTable('planned_exercise', {
    id: bigserial('id', {mode: 'number'}).primaryKey(),
    workout_session_id: bigint('workout_session_id', {mode: 'number'})
        .notNull()
        .references(() => workoutSession.id),
    coach_exercise_id: bigint('coach_exercise_id', {mode: 'number'})
        .notNull()
        .references(() => coachExercise.id),
    position: integer('position').notNull(),
    target_sets: integer('target_sets').notNull(),
    target_reps: integer('target_reps').notNull(),
    target_weight: numeric('target_weight'),
    coach_notes: text('coach_notes'),
}, (table) => [
    index('idx_planned_exercise_workout_session_id_position').on(table.workout_session_id, table.position),
    index('idx_planned_exercise_coach_exercise_id').on(table.coach_exercise_id),
]);
