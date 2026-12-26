import {TG_ERROR_POSTGRES_UNAVAILABLE, TG_ERROR_DEFAULT} from '#app/app/config/constants.js';
import {isPostgresUnavailableError} from '#app/infrastructure/persistence/postgres/postgresErrors.js';
import {BadRequestError} from '#app/shared/errors/index.js';
import {I18N_KEYS} from '#app/shared/i18n/i18nKeys.js';
import {i18nService} from '#app/shared/i18n/i18nService.js';
import {log, logError} from '#app/shared/logging/index.js';
import {conversationEngine} from '#app/modules/telegram/features/conversations/engine.js';
import type {ConversationResponse} from '#app/modules/telegram/features/conversations/model.js';
import {telegramMessagingService} from '#app/modules/telegram/features/messaging/telegramMessagingService.js';
import {tgUserRepository} from '#app/modules/telegram/repository/tgUserRepository.js';
import {ProcessorContext} from '#app/modules/telegram/model/context.js';
import type {TelegramMessage} from '#app/modules/telegram/model/telegram.js';
import {isPrivateChatFromSender, TelegramWebhookUpdate} from '#app/modules/telegram/model/telegram.js';
import {ActiveConversationPolicy, type BaseRoute} from './BaseRoute.js';
import {DAILY_WORKOUT_CALLBACK_PREFIX, FOOD_CONFIRM_CALLBACK_PREFIX} from './constants.js';
import {DailyWorkoutRoute} from './DailyWorkoutRoute.js';
import {CANCEL_COMMANDS, routeRegistry} from './registry.js';

export const routesProcessor = {
    execute: async (
        inputRequest: TelegramWebhookUpdate,
        routeInput: ProcessorContext['routeInput'] = {},
    ): Promise<void> => {
        const request = parseRequest(inputRequest);
        let matchedRoute: BaseRoute | null = null;

        try {
            const context = await buildContext(request, routeInput);

            if (await handleCallback(request, context)) {
                return;
            }

            if (await handleCancelCommand(request, context)) {
                return;
            }

            matchedRoute = findRoute(context);

            if (matchedRoute) {
                await executeMatchedRoute(context, matchedRoute, request.chatId);

                return;
            }

            if (await continueConversation(request, context)) {
                return;
            }

            await executeRoute(context, null);
        } catch (error) {
            logError('[telegram.routes] Request failed', {
                chatId: request.chatId,
                routeId: matchedRoute?.routeId,
            }, error);
            await sendRouteError(request.chatId, error);

            throw error;
        }
    },
};

interface ParsedTelegramRequest {
    chatId: number;
    text: string | null;
    message: TelegramMessage;
    callbackData?: string;
    callbackQueryId?: string;
    callbackMessageId?: number;
    callbackSenderId?: number;
}

function parseRequest(inputRequest: TelegramWebhookUpdate): ParsedTelegramRequest {
    const request = new TelegramWebhookUpdate(inputRequest);
    const callback = request.callback_query;
    const message = request.message ?? callback?.message;
    const chatId = message?.chat?.id ?? null;

    if (!message || chatId == null) {
        throw new BadRequestError('Telegram request message.chat.id is mandatory');
    }

    return {
        chatId,
        message,
        text: request.message?.text ?? null,
        callbackData: callback?.data,
        callbackQueryId: callback?.id,
        callbackMessageId: callback?.message?.message_id,
        callbackSenderId: callback?.from?.id,
    };
}

async function buildContext(
    request: ParsedTelegramRequest,
    routeInput: ProcessorContext['routeInput'],
): Promise<ProcessorContext> {
    const user = await tgUserRepository.getOrCreateUser(request.chatId, request.message);

    return new ProcessorContext({
        chatId: request.chatId,
        text: request.text,
        user,
        message: request.message,
        routeInput,
    });
}

function findRoute(context: ProcessorContext): BaseRoute | null {
    if (context.text == null) {
        return null;
    }

    return routeRegistry.find((route) => route.canHandle(context.text)) ?? null;
}

async function handleCallback(request: ParsedTelegramRequest, context: ProcessorContext): Promise<boolean> {
    if (!request.callbackData) {
        return false;
    }

    if (request.callbackQueryId) {
        await telegramMessagingService.answerCallbackQuery(request.callbackQueryId);
    }

    if (request.callbackData.startsWith(DAILY_WORKOUT_CALLBACK_PREFIX)) {
        await handleDailyWorkoutCallback(request, context);

        return true;
    }

    if (request.callbackData.startsWith(FOOD_CONFIRM_CALLBACK_PREFIX)
        && !isPrivateChatFromSender(request.message.chat, request.callbackSenderId)) {
        return true;
    }

    const response = await conversationEngine.handleCallback({
        callbackData: request.callbackData,
        messageId: request.callbackMessageId ?? 0,
        user: context.user,
    });
    await sendConversationResponse(context, response);

    if (response?.removeReplyMarkup && request.callbackMessageId) {
        await telegramMessagingService.removeReplyMarkup(context, request.callbackMessageId);
    }

    return true;
}

async function handleDailyWorkoutCallback(request: ParsedTelegramRequest, context: ProcessorContext): Promise<void> {
    if (!isPrivateChatFromSender(request.message.chat, request.callbackSenderId)) {
        return;
    }

    const value = request.callbackData?.slice(DAILY_WORKOUT_CALLBACK_PREFIX.length);
    const sessionId = value && /^\d+$/.test(value) ? Number(value) : 0;

    if (Number.isSafeInteger(sessionId) && sessionId > 0) {
        await new DailyWorkoutRoute().execute(context, sessionId, request.callbackSenderId);
    }
}

async function handleCancelCommand(request: ParsedTelegramRequest, context: ProcessorContext): Promise<boolean> {
    if (!context.text || !CANCEL_COMMANDS.has(context.text)) {
        return false;
    }

    const response = await conversationEngine.cancel(request.chatId);
    await sendConversationResponse(context, response);

    return true;
}

async function continueConversation(request: ParsedTelegramRequest, context: ProcessorContext): Promise<boolean> {
    if (request.message.photo?.length) {
        return continuePhotoConversation(request, context);
    }

    if (!context.text) {
        return false;
    }

    const response = await conversationEngine.handleText({
        text: context.text,
        user: context.user,
    });

    if (!response) {
        return false;
    }

    await sendConversationResponse(context, response);

    return true;
}

async function continuePhotoConversation(request: ParsedTelegramRequest, context: ProcessorContext): Promise<boolean> {
    const {message} = request;
    if (!isPrivateChatFromSender(message.chat, message.from?.id) || !message.message_id
        || !message.date || !message.photo?.length) {
        return true;
    }

    const response = await conversationEngine.handlePhoto({
        user: context.user,
        photo: message.photo,
        caption: message.caption,
        messageId: message.message_id,
        date: message.date,
    });
    await sendConversationResponse(context, response);

    return true;
}

async function executeRoute(context: ProcessorContext, route: BaseRoute | null): Promise<void> {
    if (!route) {
        log('[telegram.routes] No route found', {chatId: context.chatId, text: context.text});
        await telegramMessagingService.sendMessage(
            context,
            i18nService.tr(context.user.lang, I18N_KEYS.telegram.routes.unknownCommand),
        );

        return;
    }

    log('[telegram.routes] Executing route', {chatId: context.chatId, routeId: route.routeId});

    if (route.shouldSendProcessingNotice()) {
        await telegramMessagingService.sendMessage(
            context,
            i18nService.tr(context.user.lang, I18N_KEYS.telegram.routes.processing),
        );
    }

    await route.execute(context);
}

async function executeMatchedRoute(context: ProcessorContext, route: BaseRoute, chatId: number): Promise<void> {
    if (route.activeConversationPolicy === ActiveConversationPolicy.Preempt) {
        await conversationEngine.preemptActiveConversation(chatId);
    }

    await executeRoute(context, route);
}

async function sendConversationResponse(
    context: ProcessorContext,
    response: ConversationResponse | null,
): Promise<void> {
    if (!response) {
        return;
    }

    if (response.media?.length) {
        await telegramMessagingService.sendWithMedia(context, response.media);
    }

    if (response.sensitive) {
        await telegramMessagingService.sendMessage(context, response.text, response.replyMarkup, true);
    } else {
        await telegramMessagingService.sendMessage(context, response.text, response.replyMarkup);
    }
}

async function sendRouteError(chatId: number, error: unknown): Promise<void> {
    const message = isPostgresUnavailableError(error) ? TG_ERROR_POSTGRES_UNAVAILABLE : TG_ERROR_DEFAULT;

    await telegramMessagingService.sendErrorMessage(chatId, message);
}
