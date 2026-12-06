import {conversationEngine} from '#app/modules/telegram/features/conversations/engine.js';
import {telegramMessagingService} from '#app/modules/telegram/features/messaging/telegramMessagingService.js';
import {
    CONVERSATION_TYPE_BODY_MEASUREMENTS,
} from '#app/modules/telegram/features/measurements/bodyMeasurementsModel.js';
import {ActiveConversationPolicy, BaseRoute} from './BaseRoute.js';
import {MEASUREMENTS_ROUTE} from './constants.js';
import type {ProcessorContext} from '#app/modules/telegram/model/context.js';

export class MeasurementsRoute extends BaseRoute {
    activeConversationPolicy = ActiveConversationPolicy.Preempt;

    canHandle(text: string | null): boolean {
        return text === MEASUREMENTS_ROUTE;
    }

    shouldSendProcessingNotice(): boolean {
        return false;
    }

    async execute(context: ProcessorContext): Promise<void> {
        const response = await conversationEngine.start({
            type: CONVERSATION_TYPE_BODY_MEASUREMENTS,
            user: context.user,
        });
        await telegramMessagingService.sendMessage(context, response.text, response.replyMarkup);
    }
}
