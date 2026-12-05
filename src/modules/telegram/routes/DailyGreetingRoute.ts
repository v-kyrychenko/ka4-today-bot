import {BaseRoute} from './BaseRoute.js';
import {DAILY_GREETING_ROUTE} from './constants.js';
import {BadRequestError} from '#app/shared/errors/index.js';
import {promptReplyService} from '#app/modules/telegram/features/prompts/promptReplyService.js';
import {telegramMessagingService} from '#app/modules/telegram/features/messaging/telegramMessagingService.js';
import type {ProcessorContext} from '#app/modules/telegram/model/context.js';

export class DailyGreetingRoute extends BaseRoute {
    canHandle(text: string | null): boolean {
        return text === DAILY_GREETING_ROUTE;
    }

    shouldSendProcessingNotice(): boolean {
        return false;
    }

    async execute(context: ProcessorContext): Promise<void> {
        const promptRef = context.message.promptRef;

        if (!promptRef) {
            throw new BadRequestError('promptRef missing in context.message');
        }

        const reply = await promptReplyService.fetchOpenAiReply({lang: context.user.lang, promptRef});
        await telegramMessagingService.sendMessage(context, reply);
    }
}
