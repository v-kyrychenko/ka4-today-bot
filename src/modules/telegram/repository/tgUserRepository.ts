import {CLIENT_STATUS_INACTIVE} from '#app/modules/coach/clients/domain/client.js';
import {and, eq} from 'drizzle-orm';
import {tgUserMapper} from '#app/infrastructure/persistence/postgres/mappers/tgUserMapper.js';
import {getPostgresDb} from '#app/infrastructure/persistence/postgres/postgresDb.js';
import {isPostgresUniqueViolation} from '#app/infrastructure/persistence/postgres/postgresErrors.js';
import {client} from '#app/infrastructure/persistence/postgres/schema/client.js';
import {tgUser} from '#app/infrastructure/persistence/postgres/schema/tgUser.js';
import {BadRequestError} from '#app/shared/errors/index.js';
import {getCurrentDayCode} from '#app/shared/utils/dayOfWeek.js';
import type {WorkoutSchedule} from '#app/modules/telegram/features/workouts/workout.js';
import type {TelegramMessage} from '#app/modules/telegram/model/telegram.js';

export const tgUserRepository = {
    getUsersScheduledForDay,
    getUserScheduledForDay,
    getOrCreateUser,
    findByChatId,
    findActiveByChatId,
    markInactive,
};

export function getUsersScheduledForDay(dayOfWeek = getCurrentDayCode()): Promise<WorkoutSchedule[]> {
    return findScheduledRows(dayOfWeek);
}

export async function getUserScheduledForDay(
    chatId: number,
    dayOfWeek = getCurrentDayCode(),
): Promise<WorkoutSchedule | null> {
    const rows = await findScheduledRows(dayOfWeek, chatId);
    const [scheduled] = rows;

    return scheduled ?? null;
}

export async function getOrCreateUser(chatId: number, message: TelegramMessage) {
    const existing = await findByChatId(chatId);

    if (existing) {
        return existing;
    }

    try {
        const [created] = await getPostgresDb()
            .insert(tgUser)
            .values(tgUserMapper.toCreateRow(chatId, message.from))
            .returning();

        return tgUserMapper.toAppModel(created);
    } catch (error) {
        if (isPostgresUniqueViolation(error)) {
            const user = await findByChatId(chatId);

            if (user) {
                return user;
            }

            throw new BadRequestError(`User for chat id: ${chatId} not found after retry`);
        }

        throw error;
    }
}

export async function markInactive(chatId: number): Promise<boolean> {
    return getPostgresDb()
        .transaction(async (transaction) => {
            const [user] = await transaction
                .select({
                    chatId: tgUser.chat_id,
                    clientId: tgUser.client_id,
                    isActive: tgUser.is_active,
                })
                .from(tgUser)
                .where(eq(tgUser.chat_id, chatId))
                .limit(1);

            if (!user) {
                return false;
            }

            if (user.isActive) {
                await transaction
                    .update(tgUser)
                    .set({is_active: false})
                    .where(eq(tgUser.chat_id, chatId));
            }

            if (user.clientId != null) {
                await transaction
                    .update(client)
                    .set({status: CLIENT_STATUS_INACTIVE})
                    .where(eq(client.id, user.clientId));
            }

            return true;
        });
}

async function findByChatId(chatId: number) {
    const [row] = await getPostgresDb()
        .select()
        .from(tgUser)
        .where(eq(tgUser.chat_id, chatId))
        .limit(1);

    return row ? tgUserMapper.toAppModel(row) : null;
}

async function findActiveByChatId(chatId: number) {
    const [row] = await getPostgresDb()
        .select()
        .from(tgUser)
        .where(and(
            eq(tgUser.chat_id, chatId),
            eq(tgUser.is_active, true),
        ))
        .limit(1);

    return row ? tgUserMapper.toAppModel(row) : null;
}

/** @deprecated Telegram workout scheduling is disabled until it is reworked for the new schema. */
function findScheduledRows(_dayOfWeek: string, _chatId?: number): Promise<WorkoutSchedule[]> {
    return Promise.resolve([]);
}
