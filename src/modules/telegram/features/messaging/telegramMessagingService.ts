import {telegramClient} from '#app/infrastructure/integrations/telegram/telegramClient.js';
import {tgMessageLogRepository} from '#app/modules/telegram/repository/tgMessageLogRepository.js';
import {tgUserRepository} from '#app/modules/telegram/repository/tgUserRepository.js';
import {TelegramError} from '#app/shared/errors/index.js';
import {log, logError} from '#app/shared/logging/index.js';
import type {ProcessorContext} from '#app/modules/telegram/model/context.js';
import type {
    TelegramSentMessageLogInput,
} from '#app/infrastructure/persistence/postgres/mappers/telegramSentMessageLogMapper.js';

type TelegramContext = Pick<ProcessorContext, 'chatId'>;

export const telegramMessagingService = {
    answerCallbackQuery,
    removeReplyMarkup,
    sendErrorMessage,
    sendMessage,
    sendWithMedia,
};

export async function answerCallbackQuery(callbackQueryId: string): Promise<void> {
    try {
        await telegramClient.answerCallbackQuery(callbackQueryId);
    } catch (error) {
        logError(`Failed to answer Telegram callback query ${callbackQueryId}`, error);
    }
}

export async function removeReplyMarkup(context: TelegramContext, messageId: number): Promise<void> {
    const chatId = context.chatId;

    if (chatId == null) {
        throw new TelegramError('chatId is mandatory');
    }

    try {
        await telegramClient.editMessageReplyMarkup(chatId, messageId);
    } catch (error) {
        logError(`Failed to remove Telegram reply markup for ${chatId}:${messageId}`, error);
    }
}

export async function sendErrorMessage(chatId: number, message: string): Promise<void> {
    try {
        await telegramClient.sendMessage(chatId, message);
    } catch (error) {
        logError(`Failed to send error message to ${chatId}`, error);
    }
}

export async function sendMessage(
    context: TelegramContext, message: string, replyMarkup?: unknown, sensitive = false,
): Promise<void> {
    const chatId = context.chatId;

    if (chatId == null) {
        throw new TelegramError('chatId is mandatory');
    }

    try {
        if (sensitive) {
            await telegramClient.sendMessage(chatId, message, replyMarkup, {hidePayload: true});
        } else {
            await telegramClient.sendMessage(chatId, message, replyMarkup);
        }
    } catch (error) {
        const err = error instanceof Error ? error : new Error(String(error));

        if (err.message.includes('Forbidden') || err.message.includes('user is deactivated')) {
            await markUserInactive(chatId);
        } else {
            logError(`Failed to send message to ${chatId}`, err);
        }
    } finally {
        if (!sensitive) {
            await logSentMessage({chatId, messageText: message});
        }
    }
}

export type MediaEntry = string | {url: string; caption?: string};

export async function sendWithMedia(
    context: Pick<ProcessorContext, 'chatId'>,
    media: MediaEntry[] | {buffer: Buffer; filename?: string},
    caption = '',
): Promise<void> {
    const chatId = context.chatId;

    if (chatId == null) {
        throw new TelegramError('chatId is mandatory');
    }

    try {
        if (Array.isArray(media)) {
            await sendMediaEntries(chatId, media, caption);

            return;
        }

        await telegramClient.sendPhoto(
            chatId,
            {
                data: media.buffer,
                filename: media.filename ?? 'image.png',
            },
            caption,
        );
    } catch (error) {
        logError(`Failed to send media to ${chatId}`, error);
    }
}

async function sendMediaEntries(chatId: number, media: MediaEntry[], caption: string): Promise<void> {
    if (!media.length) {
        throw new TelegramError('imageUrls is mandatory');
    }

    if (media.length === 1) {
        await sendSingleMediaEntry(chatId, media[0], caption);

        return;
    }

    await telegramClient.sendMediaGroup(chatId, media, caption);
}

async function sendSingleMediaEntry(chatId: number, entry: MediaEntry, caption: string): Promise<void> {
    const url = typeof entry === 'string' ? entry : entry.url;
    const entryCaption = typeof entry === 'string' ? caption : (entry.caption ?? caption);

    await telegramClient.sendPhoto(chatId, url, entryCaption);
}

async function logSentMessage(input: TelegramSentMessageLogInput): Promise<void> {
    try {
        await tgMessageLogRepository.logSentMessage(input);
    } catch (error) {
        logError(`Failed to log sent Telegram message for ${input.chatId}`, error);

        throw error;
    }
}

async function markUserInactive(chatId: number): Promise<void> {
    try {
        const updated = await tgUserRepository.markInactive(chatId);

        if (!updated) {
            logError(`Telegram user ${chatId} not found in Postgres while marking inactive`);

            return;
        }

        log(`Removed user ${chatId} (no longer reachable)`);
    } catch (error) {
        logError(`Failed to mark Telegram user ${chatId} inactive`, error);

        throw error;
    }
}
