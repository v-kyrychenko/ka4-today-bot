import {withAppInitialization} from '#app/app/withAppInitialization.js';
import {log} from '#app/shared/logging/index.js';
import {
    buildScheduledJobFifoMessageMetadata,
    QueueRequestEnvelope,
} from '#app/modules/telegram/features/sqs/sqsFifoMessageMetadata.js';
import {DAILY_GREETING_ROUTE} from '#app/modules/telegram/routes/constants.js';
import type {WorkoutSchedule} from '#app/modules/telegram/features/workouts/workout.js';
import {tgUserRepository} from '#app/modules/telegram/repository/tgUserRepository.js';
import {sendTelegramQueueRequest} from '#app/modules/telegram/features/sqs/telegramQueueSender.js';

const DAILY_MESSAGE_JOB_NAME = 'daily-message';

export const handler = withAppInitialization(async (): Promise<void> => {
    log('Daily cron started');

    try {
        const scheduledUsers = await tgUserRepository.getUsersScheduledForDay();
        log(
            'Daily cron found scheduled users',
            scheduledUsers.map((item) => item.client.chatId),
        );

        await Promise.all(
            scheduledUsers.map(async (item) => {
                const payload = createRequest(item);
                await sendTelegramQueueRequest(
                    payload,
                    buildScheduledJobFifoMessageMetadata(payload, getDailyMessageJobName(payload)),
                );
            }),
        );
    } catch (error) {
        log('Daily cron failed', error);

        throw error;
    }

    log('Daily cron finished');
});

function createRequest(item: WorkoutSchedule): QueueRequestEnvelope {
    return new QueueRequestEnvelope({
        request: {
            message: {
                promptRef: item.dictPrompt.key,
                text: DAILY_GREETING_ROUTE,
                chat: {
                    id: item.client.chatId,
                },
            },
        },
    });
}

function getDailyMessageJobName(payload: QueueRequestEnvelope): string {
    const promptRef = payload.request.message?.promptRef?.trim();

    if (!promptRef) {
        return '';
    }

    return `${DAILY_MESSAGE_JOB_NAME}-${promptRef}`;
}
