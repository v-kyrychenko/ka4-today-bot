import {and, eq} from 'drizzle-orm';
import {workoutScheduleMapper} from '../../../../infrastructure/persistence/postgres/mappers/workoutScheduleMapper.js';
import {client} from '../../../../infrastructure/persistence/postgres/schema/client.js';
import {workoutSchedule} from '../../../../infrastructure/persistence/postgres/schema/workoutSchedule.js';
import {NotFoundError} from '../../../../shared/errors';
import {getPostgresDb} from '../../../../shared/persistence/postgres/postgresDb.js';
import type {SaveWorkoutScheduleRequest} from '../domain/workoutSchedule.js';

export const workoutScheduleRepository = {save};

async function save(request: SaveWorkoutScheduleRequest) {
    return getPostgresDb().transaction(async (transaction) => {
        const [ownedClient] = await transaction.select({id: client.id}).from(client)
            .where(and(eq(client.id, request.clientId), eq(client.coach_id, request.coachId))).for('share');
        if (!ownedClient) {
            throw new NotFoundError('Client not found');
        }

        const values = workoutScheduleMapper.toRow(request);
        const [row] = await transaction.insert(workoutSchedule).values(values)
            .onConflictDoUpdate({
                target: [workoutSchedule.client_id, workoutSchedule.day_of_week],
                set: {start_time: values.start_time, tags: values.tags},
            }).returning();
        return workoutScheduleMapper.toAppModel(row);
    });
}
