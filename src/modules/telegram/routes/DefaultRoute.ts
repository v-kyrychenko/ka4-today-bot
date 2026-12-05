import {BaseRoute} from './BaseRoute.js';
import {DEFAULT_ROUTE} from './constants.js';
import {promptReplyService} from '#app/modules/telegram/features/prompts/promptReplyService.js';
import {telegramMessagingService} from '#app/modules/telegram/features/messaging/telegramMessagingService.js';
import type {ProcessorContext} from '#app/modules/telegram/model/context.js';

export class DefaultRoute extends BaseRoute {
    canHandle(text: string | null): boolean {
        return text === DEFAULT_ROUTE;
    }

    async execute(context: ProcessorContext): Promise<void> {
        const promptRef = '42_default';
        context.message.promptRef = promptRef;
        // TODO remove promptRef from input params of fetchOpenAiReply., and put it to ProcessorContext

        const reply = await promptReplyService.fetchOpenAiReply({lang: context.user.lang, promptRef});
        await telegramMessagingService.sendMessage(context, reply);
    }
}
