import {TELEGRAM_SECURITY_TOKEN} from '#app/app/config/env.js';
import {toShortErrorLog} from '#app/shared/errors/index.js';
import {logError} from '#app/shared/logging/index.js';
import {
    buildResponse,
    buildSuccessResponse,
    type ApiGatewayHttpEvent,
    type LambdaResponse,
} from '#app/shared/types/aws.js';
import {
    buildWebhookFifoMessageMetadata,
    QueueRequestEnvelope,
} from '#app/modules/telegram/features/sqs/sqsFifoMessageMetadata.js';
import {TelegramWebhookUpdate, telegramWebhookUpdateSchema} from '#app/modules/telegram/model/telegram.js';
import {sendTelegramQueueRequest} from '#app/modules/telegram/features/sqs/telegramQueueSender.js';

export const handler = async (event: ApiGatewayHttpEvent): Promise<LambdaResponse> => {
    if (!isAuthorized(event.headers)) {
        return buildResponse(401, 'Unauthorized');
    }

    try {
        const request = new TelegramWebhookUpdate(parseWebhookBody(event.body));
        const payload = new QueueRequestEnvelope({request});
        await sendTelegramQueueRequest(payload, buildWebhookFifoMessageMetadata(payload));

        return buildSuccessResponse();
    } catch (error) {
        logError('[telegram.webhook] Failed to process webhook', toShortErrorLog(error));

        return buildSuccessResponse();
    }
};

function isAuthorized(headers: Record<string, string | undefined> = {}): boolean {
    const token = headers['x-telegram-bot-api-secret-token'] ?? headers['X-Telegram-Bot-Api-Secret-Token'];

    return token === TELEGRAM_SECURITY_TOKEN;
}

function parseWebhookBody(body?: string | null) {
    if (!body) {
        throw new Error('Missing request body');
    }

    return telegramWebhookUpdateSchema.parse(JSON.parse(body));
}
