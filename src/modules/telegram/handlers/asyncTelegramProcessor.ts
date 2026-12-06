import {withAppInitialization} from '#app/app/withAppInitialization.js';
import {log, logError} from '#app/shared/logging/index.js';
import type {LambdaResponse, SqsEvent} from '#app/shared/types/aws.js';
import {TelegramWebhookUpdate, telegramWebhookUpdateSchema} from '#app/modules/telegram/model/telegram.js';
import {queueRequestEnvelopeSchema} from '#app/modules/telegram/features/sqs/sqsFifoMessageMetadata.js';
import {routesProcessor} from '#app/modules/telegram/routes/routesProcessor.js';
import {buildResponse} from '#app/shared/types/aws.js';

export const handler = withAppInitialization(async (event: SqsEvent): Promise<LambdaResponse | undefined> => {
    log('[telegram.async] Processing SQS batch', {recordCount: event.Records.length});

    if (event.Records.length === 0) {
        return undefined;
    }

    if (event.Records.length > 1) {
        log('[telegram.async] Warning: received more than one SQS record', {recordCount: event.Records.length});
    }

    const recordIndex = 0;
    const record = event.Records[recordIndex];

    try {
        const payload = queueRequestEnvelopeSchema.parse(JSON.parse(record.body));
        const body = extractBody(payload.request);

        log('[telegram.async] Executing routes processor', {recordIndex, body});
        await routesProcessor.execute(body);
        log('[telegram.async] Record processed successfully', {recordIndex});

        return buildResponse(200, 'OK');
    } catch (error) {
        logError('[telegram.async] Record processing failed', {recordIndex, error});
        const err = error as Error & {statusCode?: number};
        const status = err.statusCode ?? 500;
        const message = err.message || 'Internal Server Error';

        return buildResponse(status, message);
    }
});

export function extractBody(input: unknown): TelegramWebhookUpdate {
    if (!input) {
        throw new Error('Missing request body');
    }

    if (typeof input === 'string') {
        try {
            input = JSON.parse(input);
        } catch {
            throw new Error('Invalid JSON in body string');
        }
    }

    const result = telegramWebhookUpdateSchema.safeParse(input);

    if (!result.success) {
        throw new Error('Unsupported body format');
    }

    return new TelegramWebhookUpdate(result.data);
}
