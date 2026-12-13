import {z} from 'zod';
import {BadRequestError} from '#app/shared/errors/index.js';
import {toIsoDate} from '#app/shared/utils/dateUtils.js';
import {
    telegramIdentifierSchema,
    telegramWebhookUpdateSchema,
} from '#app/modules/telegram/model/telegram.js';

const queueContextSchema = z.record(z.string(), z.unknown());
type QueueContext = Readonly<z.infer<typeof queueContextSchema>>;

export const queueRequestEnvelopeSchema = z.object({
    request: z.union([telegramWebhookUpdateSchema, z.string()]),
    context: queueContextSchema.optional(),
});

const scheduledJobNameSchema = z.string().trim().min(1);

export interface SqsFifoMessageMetadata {
    MessageGroupId: string;
    MessageDeduplicationId: string;
}

export class QueueRequestEnvelope {
    readonly request: z.input<typeof telegramWebhookUpdateSchema>;
    readonly context?: QueueContext;

    constructor(init?: Partial<QueueRequestEnvelope>) {
        this.request = init?.request ?? {};
        this.context = init?.context;
    }
}

export function buildWebhookFifoMessageMetadata(payload: QueueRequestEnvelope): SqsFifoMessageMetadata {
    const chatId = extractChatId(payload);
    const updateId = payload.request.update_id;

    if (!isValidId(updateId)) {
        throw new BadRequestError('Telegram request update_id is mandatory for FIFO deduplication');
    }

    return {
        MessageGroupId: String(chatId),
        MessageDeduplicationId: `telegram-update-${updateId}`,
    };
}

export function buildScheduledJobFifoMessageMetadata(
    payload: QueueRequestEnvelope,
    jobName: string,
    date = new Date(),
): SqsFifoMessageMetadata {
    const chatId = extractChatId(payload);
    const result = scheduledJobNameSchema.safeParse(jobName);

    if (!result.success) {
        throw new BadRequestError('Scheduled job name is mandatory for FIFO deduplication');
    }

    return {
        MessageGroupId: String(chatId),
        MessageDeduplicationId: `${result.data}-${chatId}-${toIsoDate(date)}`,
    };
}

function extractChatId(payload: QueueRequestEnvelope): number {
    const message = payload.request.message ?? payload.request.callback_query?.message;
    const chatId = message?.chat.id;

    if (!isValidId(chatId)) {
        throw new BadRequestError('Telegram request message.chat.id is mandatory for FIFO grouping');
    }

    return chatId;
}

function isValidId(value: unknown): value is number {
    return telegramIdentifierSchema.safeParse(value).success;
}
