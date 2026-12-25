import {and, asc, eq, inArray} from 'drizzle-orm';
import type {NodePgDatabase} from 'drizzle-orm/node-postgres';
import {WORKOUT_GENERATION_HORIZON_DAYS} from '#app/app/config/workoutGenerationEnv.js';
import {workoutScheduleMapper} from '#app/infrastructure/persistence/postgres/mappers/workoutScheduleMapper.js';
import {client} from '#app/infrastructure/persistence/postgres/schema/client.js';
import {workoutSchedule} from '#app/infrastructure/persistence/postgres/schema/workoutSchedule.js';
import {NotFoundError} from '#app/shared/errors/index.js';
import {getPostgresDb} from '#app/shared/persistence/postgres/postgresDb.js';
import type {SaveWorkoutScheduleRequest, WorkoutSchedule} from '#app/modules/coach/workouts/domain/workoutSchedule.js';
import {
    createGenerationWindow,
    generateWorkoutSessions,
} from '#app/modules/coach/workouts/application/generateWorkoutSessions.js';
import {workoutSessionRepository} from './workoutSessionRepository.js';

type ScheduleTransaction = Parameters<Parameters<NodePgDatabase['transaction']>[0]>[0];

export const workoutScheduleRepository = {findByClient, save};

async function findByClient(coachId: number, clientId: number): Promise<WorkoutSchedule[]> {
    const rows = await getPostgresDb()
        .select({schedule: workoutSchedule})
        .from(client)
        .leftJoin(workoutSchedule, eq(workoutSchedule.client_id, client.id))
        .where(and(
            eq(client.id, clientId),
            eq(client.coach_id, coachId),
        ))
        .orderBy(asc(workoutSchedule.id));

    if (rows.length === 0) {
        throw new NotFoundError('Client not found');
    }

    return rows.flatMap(({schedule}) => schedule ? [workoutScheduleMapper.toAppModel(schedule)] : []);
}

async function save(request: SaveWorkoutScheduleRequest, now = new Date()): Promise<WorkoutSchedule[]> {
    const window = createGenerationWindow(now, WORKOUT_GENERATION_HORIZON_DAYS);

    return getPostgresDb()
        .transaction(async (transaction) => {
            await requireOwnedClient(transaction, request);

            const rows = await transaction
                .select()
                .from(workoutSchedule)
                .where(eq(workoutSchedule.client_id, request.clientId));

            const existing = rows.map(workoutScheduleMapper.toAppModel);
            const affected = existing.filter((schedule) => !isUnchanged(schedule, request));

            await workoutSessionRepository.removeFutureNew(
                transaction,
                affected.map((schedule) => schedule.id),
                window.now,
            );
            await removeOmittedSchedules(transaction, existing, request);

            const saved = await saveSchedules(transaction, request);
            const changed = saved.filter((schedule) => !existing.some((previous) => schedulesMatch(previous, schedule)));
            const sessions = changed.flatMap((schedule) =>
                generateWorkoutSessions({schedule, coachId: request.coachId, window}),
            );

            await workoutSessionRepository.insert(transaction, sessions);

            return saved;
        });
}

async function requireOwnedClient(
    transaction: ScheduleTransaction,
    request: SaveWorkoutScheduleRequest,
): Promise<void> {
    // Serialize weekly replacements for this client using the existing transaction mechanism.
    const [ownedClient] = await transaction
        .select({id: client.id})
        .from(client)
        .where(and(
            eq(client.id, request.clientId),
            eq(client.coach_id, request.coachId),
        ))
        .for('update');

    if (!ownedClient) {
        throw new NotFoundError('Client not found');
    }
}

function isUnchanged(schedule: WorkoutSchedule, request: SaveWorkoutScheduleRequest): boolean {
    return request.input.some((input) => schedulesMatch(schedule, input));
}

function schedulesMatch(first: WorkoutSchedule, second: SaveWorkoutScheduleRequest['input'][number]): boolean {
    return (
        first.dayOfWeek === second.dayOfWeek &&
        first.startTime === second.startTime &&
        first.tags.length === second.tags.length &&
        first.tags.every((tag, index) => tag === second.tags[index])
    );
}

async function removeOmittedSchedules(
    transaction: ScheduleTransaction,
    existing: WorkoutSchedule[],
    request: SaveWorkoutScheduleRequest,
): Promise<void> {
    const removed = existing.filter(
        (schedule) => !request.input.some((input) => input.dayOfWeek === schedule.dayOfWeek),
    );

    if (removed.length === 0) {
        return;
    }

    await transaction
        .delete(workoutSchedule)
        .where(inArray(workoutSchedule.id, removed.map((schedule) => schedule.id)));
}

async function saveSchedules(
    transaction: ScheduleTransaction,
    request: SaveWorkoutScheduleRequest,
): Promise<WorkoutSchedule[]> {
    const saved: WorkoutSchedule[] = [];

    for (const input of request.input) {
        const values = workoutScheduleMapper.toRow(request.clientId, input);

        const [row] = await transaction
            .insert(workoutSchedule)
            .values(values)
            .onConflictDoUpdate({
                target: [workoutSchedule.client_id, workoutSchedule.day_of_week],
                set: {
                    start_time: values.start_time,
                    tags: values.tags,
                },
            })
            .returning();

        saved.push(workoutScheduleMapper.toAppModel(row));
    }

    return saved;
}
