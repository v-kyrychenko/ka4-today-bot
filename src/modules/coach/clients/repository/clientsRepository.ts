import {and, asc, count, eq} from 'drizzle-orm';
import {clientMapper} from '#app/infrastructure/persistence/postgres/mappers/clientMapper.js';
import {getPostgresDb} from '#app/infrastructure/persistence/postgres/postgresDb.js';
import {client} from '#app/infrastructure/persistence/postgres/schema/client.js';
import {NotFoundError} from '#app/shared/errors/index.js';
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
    const [row] = await getPostgresDb()
        .insert(client)
        .values(clientMapper.toCreateRow(input, coachId, new Date()
            .toISOString()))
        .returning();

    return clientMapper.toAppModel(row);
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
