import {z} from 'zod';
import {APP_TIMEZONE} from '#app/app/config/constants.js';
import {I18N_KEYS} from '#app/shared/i18n/i18nKeys.js';
import {i18nService} from '#app/shared/i18n/i18nService.js';
import {toTimestampInTimeZone} from '#app/shared/utils/dateUtils.js';
import {BaseRoute} from './BaseRoute.js';
import {DAILY_GREETING_ROUTE, DAILY_WORKOUT_CALLBACK_PREFIX} from './constants.js';
import {BadRequestError} from '#app/shared/errors/index.js';
import {log} from '#app/shared/logging/index.js';
import {dailyWorkoutRepository} from '#app/modules/telegram/repository/dailyWorkoutRepository.js';
import {promptReplyService} from '#app/modules/telegram/features/prompts/promptReplyService.js';
import {telegramMessagingService} from '#app/modules/telegram/features/messaging/telegramMessagingService.js';
import type {ProcessorContext} from '#app/modules/telegram/model/context.js';

const DAILY_WORKOUT_PROMPT_REF = 'daily_workout';
const workoutSessionIdsSchema = z.array(z.number().int().positive()).min(1);

export class DailyGreetingRoute extends BaseRoute {
    canHandle(text: string | null): boolean {
        return text === DAILY_GREETING_ROUTE;
    }

    shouldSendProcessingNotice(): boolean {
        return false;
    }

    async execute(context: ProcessorContext): Promise<void> {
        const parsedIds = workoutSessionIdsSchema.safeParse(context.routeInput.workoutSessionIds);

        if (!parsedIds.success) {
            throw new BadRequestError('Expected nonempty workoutSessionIds with positive safe integers in route input');
        }

        if (context.chatId == null) {
            throw new BadRequestError('chatId is mandatory');
        }

        const sessionIds = parsedIds.data;
        const now = new Date();
        const sessions = await dailyWorkoutRepository.findForChat(context.chatId, sessionIds, now);

        if (sessions.length === 0) {
            log('[telegram.dailyGreeting] No eligible sessions found', {chatId: context.chatId, sessionIds});

            return;
        }

        const tags = [...new Set(sessions.flatMap((session) => session.tags))];
        const nowLocal = toTimestampInTimeZone(now, APP_TIMEZONE);
        const next = sessions.find((session) => Temporal.PlainDateTime.compare(session.scheduledAt, nowLocal) >= 0);
        await this.sendGreeting(context, tags, next?.id);
    }

    private async sendGreeting(context: ProcessorContext, tags: string[], sessionId?: number): Promise<void> {
        const reply = await promptReplyService.fetchOpenAiReply({
            lang: context.user.lang,
            promptRef: DAILY_WORKOUT_PROMPT_REF,
            variables: {tags},
        });

        await telegramMessagingService.sendMessage(context, reply, buildWorkoutButton(context.user.lang, sessionId));
    }
}

function buildWorkoutButton(lang: string, sessionId?: number) {
    return sessionId === undefined ? undefined : {
        inline_keyboard: [[{
            text: i18nService.tr(lang, I18N_KEYS.telegram.dailyWorkout.open),
            callback_data: `${DAILY_WORKOUT_CALLBACK_PREFIX}${sessionId}`,
        }]],
    };
}
