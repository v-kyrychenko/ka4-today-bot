import {BaseRoute} from './BaseRoute.js';
import {DAILY_GREETING_ROUTE} from './constants.js';
import {BadRequestError} from '#app/shared/errors/index.js';
import {log} from '#app/shared/logging/index.js';
import {dailyWorkoutRepository} from '#app/modules/telegram/repository/dailyWorkoutRepository.js';
import {promptReplyService} from '#app/modules/telegram/features/prompts/promptReplyService.js';
import {telegramMessagingService} from '#app/modules/telegram/features/messaging/telegramMessagingService.js';
import type {ProcessorContext} from '#app/modules/telegram/model/context.js';

const DAILY_WORKOUT_PROMPT_REF = 'daily_workout';

export class DailyGreetingRoute extends BaseRoute {
    canHandle(text: string | null): boolean {
        return text === DAILY_GREETING_ROUTE;
    }

    shouldSendProcessingNotice(): boolean {
        return false;
    }

    async execute(context: ProcessorContext): Promise<void> {
        const sessionIds = context.message.workoutSessionIds;

        if (!sessionIds?.length) {
            throw new BadRequestError('workoutSessionIds missing in context.message');
        }

        if (context.chatId == null) {
            throw new BadRequestError('chatId is mandatory');
        }

        const sessions = await dailyWorkoutRepository.findForChat(context.chatId, sessionIds);

        if (sessions.length === 0) {
            log('[telegram.dailyGreeting] No eligible sessions found', {chatId: context.chatId, sessionIds});

            return;
        }

        const tags = [...new Set(sessions.flatMap((session) => session.tags))];
        await this.sendGreeting(context, tags);
    }

    private async sendGreeting(context: ProcessorContext, tags: string[]): Promise<void> {
        context.message.promptRef = DAILY_WORKOUT_PROMPT_REF;
        const reply = await promptReplyService.fetchOpenAiReply({
            lang: context.user.lang,
            promptRef: DAILY_WORKOUT_PROMPT_REF,
            variables: {tags},
        });

        await telegramMessagingService.sendMessage(context, reply);
    }
}
