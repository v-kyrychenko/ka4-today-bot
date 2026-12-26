import {
    telegramSentMessageLogMapper,
    type TelegramSentMessageLogInput,
} from '#app/infrastructure/persistence/postgres/mappers/telegramSentMessageLogMapper.js';
import {getPostgresDb} from '#app/infrastructure/persistence/postgres/postgresDb.js';
import {tgMsg} from '#app/infrastructure/persistence/postgres/schema/tgMsg.js';

export const tgMessageLogRepository = {
    logSentMessage,
};

export async function logSentMessage(input: TelegramSentMessageLogInput): Promise<void> {
    const createdAt = new Date().toISOString();

    await getPostgresDb()
        .insert(tgMsg)
        .values(telegramSentMessageLogMapper.toCreateRow(input, createdAt));
}
