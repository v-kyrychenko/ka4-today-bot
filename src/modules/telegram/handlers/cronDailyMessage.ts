import {withAppInitialization} from '#app/app/withAppInitialization.js';
import {log} from '#app/shared/logging/index.js';
import {
    buildScheduledJobFifoMessageMetadata,
    QueueRequestEnvelope,
} from '#app/modules/telegram/features/sqs/sqsFifoMessageMetadata.js';
import {DAILY_GREETING_ROUTE} from '#app/modules/telegram/routes/constants.js';
import {dailyWorkoutRepository} from '#app/modules/telegram/repository/dailyWorkoutRepository.js';
import type {DailyWorkoutRecipient} from '#app/modules/telegram/repository/dailyWorkoutRepository.js';
import {sendTelegramQueueRequest} from '#app/modules/telegram/features/sqs/telegramQueueSender.js';

const DAILY_MESSAGE_JOB_NAME = 'daily-message';

export const handler = withAppInitialization(async (): Promise<void> => {
    log('Daily cron started');

    try {
        const scheduledUsers = await dailyWorkoutRepository.findRecipients();
        log(
            'Daily cron found scheduled users',
            scheduledUsers.map((item) => item.chatId),
        );

        await Promise.all(
            scheduledUsers.map(async (item) => {
                const payload = createRequest(item);
                await sendTelegramQueueRequest(
                    payload,
                    buildScheduledJobFifoMessageMetadata(payload, DAILY_MESSAGE_JOB_NAME),
                );
            }),
        );
    } catch (error) {
        log('Daily cron failed', error);

        throw error;
    }

    log('Daily cron finished');
});

function createRequest(item: DailyWorkoutRecipient): QueueRequestEnvelope {
    return new QueueRequestEnvelope({
        request: {
            message: {
                text: DAILY_GREETING_ROUTE,
                chat: {
                    id: item.chatId,
                },
            },
        },
        context: {workoutSessionIds: item.workoutSessionIds},
    });
}
