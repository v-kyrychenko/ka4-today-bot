import {eq} from 'drizzle-orm';
import {performedExerciseMapper} from '#app/infrastructure/persistence/postgres/mappers/performedExerciseMapper.js';
import {performedExercise} from '#app/infrastructure/persistence/postgres/schema/performedExercise.js';
import {plannedExercise} from '#app/infrastructure/persistence/postgres/schema/plannedExercise.js';
import {BadRequestError, ConflictError} from '#app/shared/errors/index.js';
import {getPostgresDb} from '#app/shared/persistence/postgres/postgresDb.js';
import type {SaveWorkoutResultsRequest, WorkoutResults} from '#app/modules/coach/workouts/domain/workoutResults.js';
import {WorkoutSessionStatus} from '#app/modules/coach/workouts/domain/workoutSession.js';
import {
    lockOwnedWorkout,
    requireOwnedExercises,
    updateSavedWorkout,
    type WorkoutSaveTransaction,
} from './workoutSaveQueries.js';

export const workoutResultsRepository = {save};

async function save(request: SaveWorkoutResultsRequest): Promise<WorkoutResults> {
    return getPostgresDb()
        .transaction(async (transaction) => {
            const workout = await lockOwnedWorkout(transaction, request.coachId, request.workoutId);
            await requireOpenResults(transaction, request.workoutId, workout.status);

            const exerciseIds = request.input.exercises.map(({id}) => id);
            await requireOwnedExercises(transaction, request.coachId, exerciseIds);
            await requirePlannedExercises(transaction, request.workoutId, exerciseIds);

            const results: WorkoutResults = {
                workoutId: request.workoutId,
                status: WorkoutSessionStatus.Completed,
                coachNotes: appendCoachNotes(workout.coachNotes, request.input.coachNotes),
                performed: await insertExercises(transaction, request),
            };

            await updateSavedWorkout(transaction, results);

            return results;
        });
}

async function requireOpenResults(
    transaction: WorkoutSaveTransaction,
    workoutId: number,
    status: WorkoutSessionStatus,
): Promise<void> {
    if (status !== WorkoutSessionStatus.Planned) {
        throw new ConflictError('WORKOUT_RESULTS_NOT_EDITABLE', 'Only PLANNED workouts can be completed');
    }

    const [existing] = await transaction
        .select({id: performedExercise.id})
        .from(performedExercise)
        .where(eq(performedExercise.workout_session_id, workoutId))
        .limit(1);

    if (existing) {
        throw new ConflictError('WORKOUT_RESULTS_NOT_EDITABLE', 'Workout results already exist');
    }
}

async function requirePlannedExercises(
    transaction: WorkoutSaveTransaction,
    workoutId: number,
    ids: readonly number[],
): Promise<void> {
    if (ids.length === 0) {
        return;
    }

    const planned = await transaction
        .select({id: plannedExercise.coach_exercise_id})
        .from(plannedExercise)
        .where(eq(plannedExercise.workout_session_id, workoutId));

    const remaining = new Map<number, number>();
    for (const {id} of planned) {
        remaining.set(id, (remaining.get(id) ?? 0) + 1);
    }

    for (const id of ids) {
        const available = remaining.get(id) ?? 0;
        if (available === 0) {
            throw new BadRequestError('Performed exercises must match the workout plan');
        }
        remaining.set(id, available - 1);
    }
}

function appendCoachNotes(existing: string | null, submitted: string | null): string | null {
    if (!submitted?.trim()) {
        return existing;
    }

    const note = submitted.trim();

    return existing?.trim() ? `${existing.trimEnd()}\n\n${note}` : note;
}

async function insertExercises(transaction: WorkoutSaveTransaction, request: SaveWorkoutResultsRequest) {
    const exercises = [...request.input.exercises].sort((first, second) => first.position - second.position);

    if (exercises.length === 0) {
        return [];
    }

    const rows = await transaction
        .insert(performedExercise)
        .values(exercises.map((exercise) => performedExerciseMapper.toRow(request.workoutId, exercise)))
        .returning();

    return rows.sort((first, second) => first.id - second.id)
        .map((row, index) => ({
            ...performedExerciseMapper.toAppModel(row),
            position: index + 1,
        }));
}
