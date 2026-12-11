import {and, eq, inArray} from 'drizzle-orm';
import type {NodePgDatabase} from 'drizzle-orm/node-postgres';
import {plannedExerciseMapper} from '#app/infrastructure/persistence/postgres/mappers/plannedExerciseMapper.js';
import {client} from '#app/infrastructure/persistence/postgres/schema/client.js';
import {coachExercise} from '#app/infrastructure/persistence/postgres/schema/coachExercise.js';
import {plannedExercise} from '#app/infrastructure/persistence/postgres/schema/plannedExercise.js';
import {workoutSession} from '#app/infrastructure/persistence/postgres/schema/workoutSession.js';
import {BadRequestError, HttpApiError, NotFoundError} from '#app/shared/errors/index.js';
import {getPostgresDb} from '#app/shared/persistence/postgres/postgresDb.js';
import type {SaveWorkoutPlanRequest, WorkoutPlan} from '#app/modules/coach/workouts/domain/workoutPlan.js';
import {
    WorkoutSessionStatus,
    workoutSessionStatusSchema,
} from '#app/modules/coach/workouts/domain/workoutSession.js';

type PlanTransaction = Parameters<Parameters<NodePgDatabase['transaction']>[0]>[0];

export const workoutPlanRepository = {save};

async function save(request: SaveWorkoutPlanRequest): Promise<WorkoutPlan> {
    return getPostgresDb()
        .transaction(async (transaction) => {
            await requireEditableWorkout(transaction, request);
            await requireOwnedExercises(transaction, request);

            const exercises = await replaceExercises(transaction, request);

            await transaction
                .update(workoutSession)
                .set({
                    coach_notes: request.input.coachNotes,
                    status: WorkoutSessionStatus.Planned,
                })
                .where(eq(workoutSession.id, request.workoutId));

            return {
                workoutId: request.workoutId,
                status: WorkoutSessionStatus.Planned,
                coachNotes: request.input.coachNotes,
                exercises,
            };
        });
}

async function requireEditableWorkout(transaction: PlanTransaction, request: SaveWorkoutPlanRequest): Promise<void> {
    const [workout] = await transaction
        .select({status: workoutSession.status})
        .from(workoutSession)
        .innerJoin(client, eq(client.id, workoutSession.client_id))
        .where(and(
            eq(workoutSession.id, request.workoutId),
            eq(workoutSession.coach_id, request.coachId),
            eq(client.coach_id, request.coachId),
        ))
        .for('update', {of: workoutSession});

    if (!workout) {
        throw new NotFoundError('Workout not found');
    }

    const status = workoutSessionStatusSchema.parse(workout.status);

    if (status !== WorkoutSessionStatus.New && status !== WorkoutSessionStatus.Planned) {
        throw new HttpApiError(409, 'WORKOUT_PLAN_NOT_EDITABLE', 'Only NEW or PLANNED workouts can be planned');
    }
}

async function requireOwnedExercises(transaction: PlanTransaction, request: SaveWorkoutPlanRequest): Promise<void> {
    const ids = [...new Set(request.input.exercises.map((exercise) => exercise.id))];
    const exercises = await transaction
        .select({id: coachExercise.id})
        .from(coachExercise)
        .where(and(
            eq(coachExercise.coach_id, request.coachId),
            inArray(coachExercise.id, ids),
        ))
        .for('share');

    if (exercises.length !== ids.length) {
        throw new BadRequestError('One or more exercises are unavailable');
    }
}

async function replaceExercises(transaction: PlanTransaction, request: SaveWorkoutPlanRequest) {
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
