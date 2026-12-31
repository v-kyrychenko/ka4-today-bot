import {and, eq, inArray} from 'drizzle-orm';
import type {NodePgDatabase} from 'drizzle-orm/node-postgres';
import {client} from '#app/infrastructure/persistence/postgres/schema/client.js';
import {coachExercise} from '#app/infrastructure/persistence/postgres/schema/coachExercise.js';
import {workoutSession} from '#app/infrastructure/persistence/postgres/schema/workoutSession.js';
import {BadRequestError, NotFoundError} from '#app/shared/errors/index.js';
import {workoutSessionStatusSchema, type WorkoutSessionStatus} from '#app/modules/coach/workouts/domain/workoutSession.js';

export type WorkoutSaveTransaction = Parameters<Parameters<NodePgDatabase['transaction']>[0]>[0];

export async function lockOwnedWorkout(transaction: WorkoutSaveTransaction, coachId: number, workoutId: number) {
    const [workout] = await transaction
        .select({
            status: workoutSession.status,
            coachNotes: workoutSession.coach_notes,
        })
        .from(workoutSession)
        .innerJoin(client, eq(client.id, workoutSession.client_id))
        .where(and(
            eq(workoutSession.id, workoutId),
            eq(workoutSession.coach_id, coachId),
            eq(client.coach_id, coachId),
        ))
        .for('update', {of: workoutSession});

    if (!workout) {
        throw new NotFoundError('Workout not found');
    }

    return {...workout, status: workoutSessionStatusSchema.parse(workout.status)};
}

export async function requireOwnedExercises(
    transaction: WorkoutSaveTransaction,
    coachId: number,
    exerciseIds: readonly number[],
): Promise<void> {
    const ids = [...new Set(exerciseIds)];

    if (ids.length === 0) {
        return;
    }

    const exercises = await transaction
        .select({id: coachExercise.id})
        .from(coachExercise)
        .where(and(
            eq(coachExercise.coach_id, coachId),
            inArray(coachExercise.id, ids),
        ))
        .for('share');

    if (exercises.length !== ids.length) {
        throw new BadRequestError('One or more exercises are unavailable');
    }
}

interface WorkoutSaveUpdate {
    readonly workoutId: number;
    readonly status: WorkoutSessionStatus;
    readonly coachNotes: string | null;
}

export async function updateSavedWorkout(transaction: WorkoutSaveTransaction, update: WorkoutSaveUpdate): Promise<void> {
    await transaction
        .update(workoutSession)
        .set({
            coach_notes: update.coachNotes,
            status: update.status,
        })
        .where(eq(workoutSession.id, update.workoutId));
}
