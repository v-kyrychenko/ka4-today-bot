import {conversationEngine} from '#app/modules/telegram/features/conversations/engine.js';
import {FOOD_LOGGING_TYPE} from '#app/modules/telegram/features/foodLogging/foodLoggingModel.js';
import {telegramMessagingService} from '#app/modules/telegram/features/messaging/telegramMessagingService.js';
import type {ProcessorContext} from '#app/modules/telegram/model/context.js';
import {isPrivateChatFromSender} from '#app/modules/telegram/model/telegram.js';
import {BaseRoute} from './BaseRoute.js';
import {FOOD_LOGGING_ROUTE} from './constants.js';

export class FoodLoggingRoute extends BaseRoute {
    readonly routeId = FOOD_LOGGING_ROUTE;

    shouldSendProcessingNotice(): boolean {
        return false;
    }

    async execute(context: ProcessorContext): Promise<void> {
        if (context.message.chat.id !== context.user.chatId
            || !isPrivateChatFromSender(context.message.chat, context.message.from?.id)) {
            return;
        }

        await conversationEngine.preemptActiveConversation(context.user.chatId);
        const response = await conversationEngine.start({type: FOOD_LOGGING_TYPE, user: context.user});
        await telegramMessagingService.sendMessage(context, response.text, response.replyMarkup);
    }
}
