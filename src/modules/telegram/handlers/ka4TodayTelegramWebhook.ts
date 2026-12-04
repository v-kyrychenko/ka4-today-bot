import {TELEGRAM_SECURITY_TOKEN} from '../../../app/config/env.js';
import {toShortErrorLog} from '../../../shared/errors';
import {logError} from '../../../shared/logging';
import {
    buildResponse,
    buildSuccessResponse,
    type ApiGatewayHttpEvent,
    type LambdaResponse,
} from '../../../shared/types/aws.js';
import {buildWebhookFifoMessageMetadata, QueueRequestEnvelope} from '../features/sqs/sqsFifoMessageMetadata.js';
import {TelegramWebhookUpdate, telegramWebhookUpdateSchema} from '../model/telegram.js';
import {sendTelegramQueueRequest} from '../features/sqs/telegramQueueSender.js';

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
