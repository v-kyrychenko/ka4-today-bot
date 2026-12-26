import {withAppInitialization} from '#app/app/withAppInitialization.js';
import {log, logError} from '#app/shared/logging/index.js';
import type {LambdaResponse, SqsEvent} from '#app/shared/types/aws.js';
import {queueRequestEnvelopeSchema} from '#app/modules/telegram/features/sqs/sqsFifoMessageMetadata.js';
import {telegramWebhookUpdateSchema} from '#app/modules/telegram/model/telegram.js';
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
    const recordDetails = {recordIndex, messageId: record.messageId};
    let phase = 'parse-envelope';

    try {
        const payload = queueRequestEnvelopeSchema.parse(JSON.parse(record.body));
        phase = 'parse-request';
        const request = extractBody(payload.request);

        phase = 'dispatch';
        log('[telegram.async] Executing routes processor', recordDetails);
        await routesProcessor.execute(request, payload.context);
        log('[telegram.async] Record processed successfully', recordDetails);

        return buildResponse(200, 'OK');
    } catch (error) {
        const status = error instanceof Error && 'statusCode' in error && typeof error.statusCode === 'number'
            ? error.statusCode
            : 500;
        const message = error instanceof Error && error.message ? error.message : 'Internal Server Error';
        logError('[telegram.async] Record processing failed', {...recordDetails, phase, status}, error);

        return buildResponse(status, message);
    }
});

export function extractBody(input: unknown) {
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

    return result.data;
}
