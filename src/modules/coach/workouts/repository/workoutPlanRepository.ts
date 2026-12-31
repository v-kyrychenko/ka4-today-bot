import {eq} from 'drizzle-orm';
import {plannedExerciseMapper} from '#app/infrastructure/persistence/postgres/mappers/plannedExerciseMapper.js';
import {plannedExercise} from '#app/infrastructure/persistence/postgres/schema/plannedExercise.js';
import {ConflictError} from '#app/shared/errors/index.js';
import {getPostgresDb} from '#app/shared/persistence/postgres/postgresDb.js';
import type {SaveWorkoutPlanRequest, WorkoutPlan} from '#app/modules/coach/workouts/domain/workoutPlan.js';
import {WorkoutSessionStatus} from '#app/modules/coach/workouts/domain/workoutSession.js';
import {
    lockOwnedWorkout,
    requireOwnedExercises,
    updateSavedWorkout,
    type WorkoutSaveTransaction,
} from './workoutSaveQueries.js';

export const workoutPlanRepository = {save};

async function save(request: SaveWorkoutPlanRequest): Promise<WorkoutPlan> {
    return getPostgresDb()
        .transaction(async (transaction) => {
            const workout = await lockOwnedWorkout(transaction, request.coachId, request.workoutId);

            if (workout.status !== WorkoutSessionStatus.New && workout.status !== WorkoutSessionStatus.Planned) {
                throw new ConflictError('WORKOUT_PLAN_NOT_EDITABLE', 'Only NEW or PLANNED workouts can be planned');
            }

            await requireOwnedExercises(transaction, request.coachId, request.input.exercises.map(({id}) => id));

            const exercises = await replaceExercises(transaction, request);
            const plan: WorkoutPlan = {
                workoutId: request.workoutId,
                status: WorkoutSessionStatus.Planned,
                coachNotes: request.input.coachNotes,
                exercises,
            };

            await updateSavedWorkout(transaction, plan);

            return plan;
        });
}

async function replaceExercises(transaction: WorkoutSaveTransaction, request: SaveWorkoutPlanRequest) {
    await transaction
        .delete(plannedExercise)
        .where(eq(plannedExercise.workout_session_id, request.workoutId));

    const rows = await transaction
        .insert(plannedExercise)
        .values(request.input.exercises.map((exercise) => plannedExerciseMapper.toRow(request.workoutId, exercise)))
        .returning();

    return rows.map(plannedExerciseMapper.toAppModel)
        .sort((first, second) => first.position - second.position);
}
