import {z} from 'zod';
import {TELEGRAM_BOT_TOKEN} from '#app/app/config/env.js';
import {TelegramError} from '#app/shared/errors/index.js';
import {httpRequest} from '#app/shared/http/httpClient.js';
import {
    MAX_TELEGRAM_PHOTO_BYTES,
    REDACTED_TELEGRAM_TOKEN,
    TELEGRAM_API_LABEL,
    TELEGRAM_BASE_URL,
    TELEGRAM_HEADERS,
    TELEGRAM_PHOTO_DOWNLOAD_TIMEOUT_MS,
    TELEGRAM_PHOTO_JPEG_SIGNATURE,
    TELEGRAM_PHOTO_PATH_PATTERN,
} from './telegramConfig.js';

export const telegramClient = {
    answerCallbackQuery,
    deleteMyCommands,
    editMessageReplyMarkup,
    getMyCommands,
    downloadPhoto,
    sendMessage,
    sendPhoto,
    sendMediaGroup,
    setMyCommands,
};

export interface TelegramBotCommand {
    command: string;
    description: string;
}

export type TelegramBotCommandScope = {type: 'default'} | {type: 'chat'; chat_id: number | string};

interface TelegramPhotoInput {
    data: Buffer;
    filename: string;
}

export interface TelegramMessageEntity {
    readonly type: 'expandable_blockquote';
    readonly offset: number;
    readonly length: number;
}

interface TelegramTextOptions {
    readonly entities?: readonly TelegramMessageEntity[];
    readonly previewUrl?: string;
    readonly hidePayload?: boolean;
}

interface TelegramTextBody {
    chat_id: number;
    text: string;
    entities?: readonly TelegramMessageEntity[];
    reply_markup?: unknown;
    link_preview_options?: {
        url: string;
        prefer_large_media: boolean;
        show_above_text: boolean;
    };
}

interface TelegramApiResponse<TResult = unknown> {
    ok: boolean;
    result?: TResult;
}

interface TelegramMediaItem {
    type: 'photo';
    media: string;
    caption?: string;
}

export async function answerCallbackQuery(callbackQueryId: string): Promise<void> {
    const telegramRequest = buildTelegramRequest('answerCallbackQuery');
    const body = {
        callback_query_id: callbackQueryId,
    };

    await httpRequest<TelegramApiResponse, typeof body>({
        method: 'POST',
        path: telegramRequest.path,
        endpointUrl: TELEGRAM_BASE_URL,
        logUrl: telegramRequest.logUrl,
        headers: TELEGRAM_HEADERS,
        body,
        label: TELEGRAM_API_LABEL,
        errorClass: TelegramError,
    });
}

export async function editMessageReplyMarkup(
    chatId: number,
    messageId: number,
    replyMarkup: unknown = {inline_keyboard: []},
): Promise<void> {
    const telegramRequest = buildTelegramRequest('editMessageReplyMarkup');
    const body = {
        chat_id: chatId,
        message_id: messageId,
        reply_markup: replyMarkup,
    };

    await httpRequest<TelegramApiResponse, typeof body>({
        method: 'POST',
        path: telegramRequest.path,
        endpointUrl: TELEGRAM_BASE_URL,
        logUrl: telegramRequest.logUrl,
        headers: TELEGRAM_HEADERS,
        body,
        label: TELEGRAM_API_LABEL,
        errorClass: TelegramError,
    });
}

export async function getMyCommands(
    scope: TelegramBotCommandScope,
    languageCode?: string,
): Promise<TelegramBotCommand[]> {
    const telegramRequest = buildTelegramRequest('getMyCommands');
    const body = withLanguageCode({scope}, languageCode);
    const response = await httpRequest<TelegramApiResponse<TelegramBotCommand[]>, typeof body>({
        method: 'POST',
        path: telegramRequest.path,
        endpointUrl: TELEGRAM_BASE_URL,
        logUrl: telegramRequest.logUrl,
        headers: TELEGRAM_HEADERS,
        body,
        label: TELEGRAM_API_LABEL,
        errorClass: TelegramError,
    });

    return response.result ?? [];
}

export async function setMyCommands(
    commands: TelegramBotCommand[],
    scope: TelegramBotCommandScope,
    languageCode?: string,
): Promise<void> {
    const telegramRequest = buildTelegramRequest('setMyCommands');
    const body = withLanguageCode({commands, scope}, languageCode);

    await httpRequest<TelegramApiResponse, typeof body>({
        method: 'POST',
        path: telegramRequest.path,
        endpointUrl: TELEGRAM_BASE_URL,
        logUrl: telegramRequest.logUrl,
        headers: TELEGRAM_HEADERS,
        body,
        label: TELEGRAM_API_LABEL,
        errorClass: TelegramError,
    });
}

export async function deleteMyCommands(scope: TelegramBotCommandScope, languageCode?: string): Promise<void> {
    const telegramRequest = buildTelegramRequest('deleteMyCommands');
    const body = withLanguageCode({scope}, languageCode);

    await httpRequest<TelegramApiResponse, typeof body>({
        method: 'POST',
        path: telegramRequest.path,
        endpointUrl: TELEGRAM_BASE_URL,
        logUrl: telegramRequest.logUrl,
        headers: TELEGRAM_HEADERS,
        body,
        label: TELEGRAM_API_LABEL,
        errorClass: TelegramError,
    });
}

export async function sendMessage(
    chatId: number,
    message: string,
    replyMarkup?: unknown,
    options?: TelegramTextOptions,
): Promise<void> {
    const telegramRequest = buildTelegramRequest('sendMessage');
    const body: TelegramTextBody = {
        chat_id: chatId,
        text: message,
        entities: options?.entities,
    };

    if (replyMarkup !== undefined) {
        body.reply_markup = replyMarkup;
    }
    if (options?.previewUrl) {
        body.link_preview_options = {
            url: options.previewUrl,
            prefer_large_media: true,
            show_above_text: true,
        };
    }

    await httpRequest<TelegramApiResponse, typeof body>({
        method: 'POST',
        path: telegramRequest.path,
        endpointUrl: TELEGRAM_BASE_URL,
        logUrl: telegramRequest.logUrl,
        headers: TELEGRAM_HEADERS,
        body,
        label: TELEGRAM_API_LABEL,
        errorClass: TelegramError,
        hidePayload: options?.hidePayload,
    });
}

export async function sendPhoto(
    chatId: number,
    photo: string | TelegramPhotoInput,
    caption = '',
    hidePayload = false,
    replyMarkup?: unknown,
    captionEntities?: readonly TelegramMessageEntity[],
): Promise<void> {
    const telegramRequest = buildTelegramRequest('sendPhoto');

    if (typeof photo === 'string') {
        await httpRequest<TelegramApiResponse>({
            method: 'POST',
            path: telegramRequest.path,
            endpointUrl: TELEGRAM_BASE_URL,
            logUrl: telegramRequest.logUrl,
            headers: TELEGRAM_HEADERS,
            body: {
                chat_id: chatId,
                photo,
                caption,
                caption_entities: captionEntities,
                reply_markup: replyMarkup,
            },
            label: TELEGRAM_API_LABEL,
            errorClass: TelegramError,
            hidePayload,
        });

        return;
    }

    const formData = new FormData();
    formData.set('chat_id', String(chatId));
    formData.set('caption', caption);
    if (captionEntities?.length) {
        formData.set('caption_entities', JSON.stringify(captionEntities));
    }
    if (replyMarkup !== undefined) {
        formData.set('reply_markup', JSON.stringify(replyMarkup));
    }
    formData.set('photo', new Blob([new Uint8Array(photo.data)]), photo.filename);

    await httpRequest<TelegramApiResponse, FormData>({
        method: 'POST',
        path: telegramRequest.path,
        endpointUrl: TELEGRAM_BASE_URL,
        logUrl: telegramRequest.logUrl,
        body: formData,
        label: TELEGRAM_API_LABEL,
        errorClass: TelegramError,
        hidePayload,
    });
}

export async function sendMediaGroup(
    chatId: number,
    items: Array<string | {url: string; caption?: string}>,
    caption = '',
): Promise<void> {
    const telegramRequest = buildTelegramRequest('sendMediaGroup');
    const media: TelegramMediaItem[] = items.map((item, index) => {
        const url = typeof item === 'string' ? item : item.url;
        const itemCaption = typeof item === 'string' ? undefined : item.caption;

        return {
            type: 'photo',
            media: url,
            ...(itemCaption ? {caption: itemCaption} : index === 0 && caption ? {caption} : {}),
        };
    });

    await httpRequest<TelegramApiResponse, {chat_id: number; media: TelegramMediaItem[]}>({
        method: 'POST',
        path: telegramRequest.path,
        endpointUrl: TELEGRAM_BASE_URL,
        logUrl: telegramRequest.logUrl,
        headers: TELEGRAM_HEADERS,
        body: {
            chat_id: chatId,
            media,
        },
        label: TELEGRAM_API_LABEL,
        errorClass: TelegramError,
    });
}

function buildTelegramRequest(methodName: string): {path: string; logUrl: string} {
    return {
        path: `/${TELEGRAM_BOT_TOKEN}/${methodName}`,
        logUrl: `${TELEGRAM_BASE_URL}/${REDACTED_TELEGRAM_TOKEN}/${methodName}`,
    };
}

function withLanguageCode<T extends object>(body: T, languageCode?: string): T & {language_code?: string} {
    return languageCode ? {...body, language_code: languageCode} : body;
}

const telegramFileResponseSchema = z.object({
    ok: z.literal(true),
    result: z.object({
        file_path: z.string().regex(TELEGRAM_PHOTO_PATH_PATTERN),
        file_size: z.number().int().positive().max(MAX_TELEGRAM_PHOTO_BYTES).optional(),
    }),
});

export async function downloadPhoto(fileId: string): Promise<Buffer> {
    const request = buildTelegramRequest('getFile');
    try {
        const response = await httpRequest<unknown>({
            method: 'POST',
            path: request.path,
            endpointUrl: TELEGRAM_BASE_URL,
            logUrl: request.logUrl,
            headers: TELEGRAM_HEADERS,
            body: {file_id: fileId},
            label: TELEGRAM_API_LABEL,
            errorClass: TelegramError,
            hidePayload: true,
        });
        const file = telegramFileResponseSchema.parse(response).result;

        return await fetchPhotoBytes(file.file_path);
    } catch {
        throw new TelegramError('Unable to download Telegram photo');
    }
}

async function fetchPhotoBytes(path: string): Promise<Buffer> {
    const response = await fetch(`${TELEGRAM_BASE_URL}/file/${TELEGRAM_BOT_TOKEN}/${path}`, {
        signal: AbortSignal.timeout(TELEGRAM_PHOTO_DOWNLOAD_TIMEOUT_MS),
        redirect: 'error',
    });

    if (!response.ok || Number(response.headers.get('content-length')) > MAX_TELEGRAM_PHOTO_BYTES) {
        throw new TelegramError('Invalid Telegram photo response');
    }

    const bytes = Buffer.from(await response.arrayBuffer());

    if (bytes.length > MAX_TELEGRAM_PHOTO_BYTES
        || !TELEGRAM_PHOTO_JPEG_SIGNATURE.every((byte, index) => bytes[index] === byte)) {
        throw new TelegramError('Unsupported Telegram photo');
    }

    return bytes;
}
