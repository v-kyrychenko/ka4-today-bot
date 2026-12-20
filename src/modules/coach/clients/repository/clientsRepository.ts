import {and, asc, count, eq} from 'drizzle-orm';
import {APP_TIMEZONE} from '#app/app/config/constants.js';
import {bodyMeasurementLogMapper} from '#app/infrastructure/persistence/postgres/mappers/bodyMeasurementLogMapper.js';
import {bodyMeasurementLog} from '#app/infrastructure/persistence/postgres/schema/bodyMeasurementLog.js';
import {BodyMeasurementType, getExpectedBodyMeasurementUnit} from '#app/shared/domain/bodyMeasurement.js';
import {toIsoDateInTimeZone} from '#app/shared/utils/dateUtils.js';
import {clientMapper} from '#app/infrastructure/persistence/postgres/mappers/clientMapper.js';
import {getPostgresDb} from '#app/infrastructure/persistence/postgres/postgresDb.js';
import {client} from '#app/infrastructure/persistence/postgres/schema/client.js';
import {ConflictError, NotFoundError} from '#app/shared/errors/index.js';
import type {
    ClientCreateInput,
    ClientListRequest,
    ClientUpdateInput,
} from '#app/modules/coach/clients/domain/client.js';

export const clientsRepository = {
    findAll,
    findById,
    create,
    update,
};

export async function findAll(input: ClientListRequest) {
    const offset = input.page * input.size;
    const filter = eq(client.coach_id, input.coachId);
    const [summary] = await getPostgresDb()
        .select({total: count()})
        .from(client)
        .where(filter);

    const rows = await getPostgresDb()
        .select()
        .from(client)
        .where(filter)
        .orderBy(asc(client.id))
        .limit(input.size)
        .offset(offset);

    return {
        items: rows.map(clientMapper.toAppModel),
        total: summary.total,
    };
}

export async function findById(coachId: number, clientId: number) {
    const [row] = await getPostgresDb()
        .select()
        .from(client)
        .where(and(
            eq(client.coach_id, coachId),
            eq(client.id, clientId),
        ))
        .limit(1);

    if (!row) {
        throw new NotFoundError('Client not found');
    }

    return clientMapper.toAppModel(row);
}

export async function create(coachId: number, input: ClientCreateInput) {
    return getPostgresDb().transaction(async (tx) => {
        const now = new Date();
        const [row] = await tx
            .insert(client)
            .values(clientMapper.toCreateRow(input, coachId, now.toISOString()))
            .onConflictDoNothing({target: client.key})
            .returning();

        if (!row) {
            throw new ConflictError('CLIENT_KEY_CONFLICT', 'Client key already exists');
        }

        if (input.initialWeight != null) {
            const measurement = bodyMeasurementLogMapper.toCreateRow({
                clientId: row.id,
                createdAt: toIsoDateInTimeZone(now, APP_TIMEZONE),
                amount: input.initialWeight,
                type: BodyMeasurementType.WEIGHT,
                unitKey: getExpectedBodyMeasurementUnit(BodyMeasurementType.WEIGHT),
            });
            await tx
                .insert(bodyMeasurementLog)
                .values(measurement);
        }

        return clientMapper.toAppModel(row);
    });
}

export async function update(coachId: number, clientId: number, input: ClientUpdateInput) {
    const [row] = await getPostgresDb()
        .update(client)
        .set(clientMapper.toUpdateRow(input))
        .where(and(
            eq(client.coach_id, coachId),
            eq(client.id, clientId),
        ))
        .returning();

    if (!row) {
        throw new NotFoundError('Client not found');
    }

    return clientMapper.toAppModel(row);
}
