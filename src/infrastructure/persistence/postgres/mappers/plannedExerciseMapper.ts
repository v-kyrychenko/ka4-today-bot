import type {plannedExercise} from '#app/infrastructure/persistence/postgres/schema/plannedExercise.js';
import {plannedExerciseSchema} from '#app/shared/domain/plannedExercise.js';
import type {PlannedExercise} from '#app/shared/domain/plannedExercise.js';
import {exerciseContentMapper, type ExerciseContentRow} from './exerciseContentMapper.js';

export const plannedExerciseMapper = {toRow, toAppModel, toDetailedModel};

function toRow(workoutId: number, exercise: PlannedExercise): typeof plannedExercise.$inferInsert {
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

function toAppModel(row: typeof plannedExercise.$inferSelect): PlannedExercise {
    return plannedExerciseSchema.parse({
        id: row.coach_exercise_id,
        position: row.position,
        sets: row.target_sets,
        reps: row.target_reps,
        weight: row.target_weight === null ? null : Number(row.target_weight),
        coachNotes: row.coach_notes,
    });
}

function toDetailedModel(row: typeof plannedExercise.$inferSelect, catalog: ExerciseContentRow, lang?: string) {
    return {
        ...toAppModel(row),
        ...exerciseContentMapper.toContent(catalog, lang),
    };
}
