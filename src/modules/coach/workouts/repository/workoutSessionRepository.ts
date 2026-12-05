import {and, eq, gt, inArray, max} from 'drizzle-orm';
import type {NodePgDatabase} from 'drizzle-orm/node-postgres';
import {workoutSessionMapper} from '#app/infrastructure/persistence/postgres/mappers/workoutSessionMapper.js';
import {workoutScheduleMapper} from '#app/infrastructure/persistence/postgres/mappers/workoutScheduleMapper.js';
import {client} from '#app/infrastructure/persistence/postgres/schema/client.js';
import {workoutSchedule} from '#app/infrastructure/persistence/postgres/schema/workoutSchedule.js';
import {workoutSession} from '#app/infrastructure/persistence/postgres/schema/workoutSession.js';
import {getPostgresDb} from '#app/shared/persistence/postgres/postgresDb.js';
import type {GeneratedWorkoutSession} from '#app/modules/coach/workouts/domain/workoutSession.js';

type SessionDatabase = Pick<NodePgDatabase, 'select' | 'insert' | 'delete'>;

export const workoutSessionRepository = {findGenerationCandidates, insert, removeFutureNew};

async function findGenerationCandidates(coachId?: number) {
    const rows = await getPostgresDb()
        .select({
            schedule: workoutSchedule,
            coachId: client.coach_id,
            latestScheduledAt: max(workoutSession.scheduled_at),
        })
        .from(workoutSchedule)
        .innerJoin(client, eq(client.id, workoutSchedule.client_id))
        .leftJoin(workoutSession, eq(workoutSession.workout_schedule_id, workoutSchedule.id))
        .where(coachId === undefined ? undefined : eq(client.coach_id, coachId))
        .groupBy(workoutSchedule.id, client.coach_id);

    return rows.map((row) => ({
        ...row,
        schedule: workoutScheduleMapper.toAppModel(row.schedule),
    }));
}

async function insert(database: SessionDatabase, sessions: readonly GeneratedWorkoutSession[]): Promise<number> {
    if (sessions.length === 0) {
        return 0;
    }

    const rows = await database
        .insert(workoutSession)
        .values(sessions.map(workoutSessionMapper.toRow))
        .onConflictDoNothing({target: [workoutSession.workout_schedule_id, workoutSession.scheduled_at]})
        .returning({id: workoutSession.id});

    return rows.length;
}

async function removeFutureNew(database: SessionDatabase, scheduleIds: number[], now: string): Promise<void> {
    if (scheduleIds.length === 0) {
        return;
    }

    await database
        .delete(workoutSession)
        .where(and(
            inArray(workoutSession.workout_schedule_id, scheduleIds),
            eq(workoutSession.status, 'NEW'),
            gt(workoutSession.scheduled_at, now),
        ));
}
