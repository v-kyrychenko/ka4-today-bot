import type {performedExercise} from '#app/infrastructure/persistence/postgres/schema/performedExercise.js';
import {performedExerciseSchema, type PerformedExercise} from '#app/shared/domain/performedExercise.js';

export const performedExerciseMapper = {toAppModel};

function toAppModel(row: typeof performedExercise.$inferSelect): PerformedExercise {
    return performedExerciseSchema.parse({
        id: row.coach_exercise_id,
        sets: row.sets,
        reps: row.reps,
        weight: row.weight === null ? null : Number(row.weight),
        coachNotes: row.coach_notes,
    });
}
