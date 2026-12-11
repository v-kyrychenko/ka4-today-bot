import type {plannedExercise} from '#app/infrastructure/persistence/postgres/schema/plannedExercise.js';
import {
    plannedExerciseInputSchema,
    type PlannedExerciseInput,
} from '#app/modules/coach/workouts/domain/workoutPlan.js';

export const plannedExerciseMapper = {toRow, toAppModel};

function toRow(workoutId: number, exercise: PlannedExerciseInput): typeof plannedExercise.$inferInsert {
    return {
        workout_session_id: workoutId,
        coach_exercise_id: exercise.id,
        position: exercise.position,
        target_sets: exercise.sets,
        target_reps: exercise.reps,
        target_weight: exercise.weight === null ? null : String(exercise.weight),
        coach_notes: exercise.coachNotes,
    };
}

function toAppModel(row: typeof plannedExercise.$inferSelect): PlannedExerciseInput {
    return plannedExerciseInputSchema.parse({
        id: row.coach_exercise_id,
        position: row.position,
        sets: row.target_sets,
        reps: row.target_reps,
        weight: row.target_weight === null ? null : Number(row.target_weight),
        coachNotes: row.coach_notes,
    });
}
