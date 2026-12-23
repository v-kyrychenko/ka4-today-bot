import {z} from 'zod';
import {APP_TIMEZONE} from '#app/app/config/constants.js';
import {I18N_KEYS} from '#app/shared/i18n/i18nKeys.js';
import {log, logError} from '#app/shared/logging/index.js';
import {toTimestampInTimeZone} from '#app/shared/utils/dateUtils.js';
import {foodLogRepository} from '#app/modules/telegram/repository/foodLogRepository.js';
import {tgConversationStateRepository} from '#app/modules/telegram/repository/tgConversationStateRepository.js';
import type {TgConversationStateRow} from '#app/modules/telegram/repository/tgConversationStateRepository.js';
import {FOOD_CONFIRM_CALLBACK_PREFIX} from '#app/modules/telegram/routes/constants.js';
import {
    localizedButton,
    localizedResponse,
} from '#app/modules/telegram/features/conversations/conversationResponses.js';
import {ConversationStartOutcome} from '#app/modules/telegram/features/conversations/model.js';
import type {
    ConversationDefinition, ConversationPhotoContext, ConversationCallbackContext, ConversationResponse,
    ConversationStartResult,
} from '#app/modules/telegram/features/conversations/model.js';
import type {TelegramUserAccount} from '#app/modules/telegram/model/telegram.js';
import {analyzeFood, FoodAnalysisError} from './foodAnalysis.js';
import {FOOD_LOGGING_TYPE, WAITING_PHOTO, WAITING_CONFIRMATION} from './foodLoggingModel.js';
import type {FoodDraft} from './foodLoggingModel.js';

const labels = I18N_KEYS.telegram.conversations.foodLogging;
const startedStateSchema = z.object({clientId: z.number().int().positive()});

export const foodLoggingConversation: ConversationDefinition = {
    type: FOOD_LOGGING_TYPE,
    initialStep: WAITING_PHOTO,
    steps: {
        [WAITING_PHOTO]: {onPhoto: handlePhoto},
        [WAITING_CONFIRMATION]: {onCallback: handleConfirmation},
    },
    onStart: start,
    onCancel: discardDraft,
    onExpire: discardDraft,
    onPreempt: discardDraft,
};

async function start(user: TelegramUserAccount): Promise<ConversationStartResult> {
    if (!await isEligible(user)) {
        log('[telegram.food] Start denied', {chatId: user.chatId});
        return {outcome: ConversationStartOutcome.Aborted, response: localizedResponse(user.lang, labels.notLinked)};
    }

    return {
        outcome: ConversationStartOutcome.Started,
        data: {clientId: user.clientId},
        response: localizedResponse(user.lang, labels.initial),
    };
}

async function isEligible(user: TelegramUserAccount): Promise<boolean> {
    return user.clientId != null && await foodLogRepository.isEligible(user.chatId, user.clientId);
}

async function handlePhoto(context: ConversationPhotoContext): Promise<ConversationResponse> {
    const {user} = context;
    const started = startedStateSchema.safeParse(context.state.data);
    if (user.clientId == null || started.data?.clientId !== user.clientId || !await isEligible(user)) {
        return localizedResponse(user.lang, labels.notLinked);
    }

    log('[telegram.food] Analysis started', {conversationId: context.state.id, messageId: context.messageId});
    const draft = await analyzeDraft(context, user.clientId);
    log('[telegram.food] Analysis finished', {conversationId: context.state.id, recognized: draft !== null});

    return draft ? saveDraft(context, draft) : localizedResponse(user.lang, labels.invalid);
}

async function analyzeDraft(context: ConversationPhotoContext, clientId: number): Promise<FoodDraft | null> {
    try {
        const comment = context.caption?.trim() ? context.caption : null;
        const estimate = await analyzeFood(context.photo, context.user.lang, comment);

        return estimate ? {
            ...estimate,
            comment,
            clientId,
            messageId: context.messageId,
            loggedAt: toTimestampInTimeZone(new Date(context.date * 1000), APP_TIMEZONE),
        } : null;
    } catch (error) {
        const reason = error instanceof FoodAnalysisError ? error.stage : 'unexpected';
        logError('[telegram.food] Analysis failed', {conversationId: context.state.id, reason});

        return null;
    }
}

async function saveDraft(context: ConversationPhotoContext, draft: FoodDraft): Promise<ConversationResponse> {
    const updated = await tgConversationStateRepository.updateConversation({
        id: context.state.id,
        currentStep: WAITING_CONFIRMATION,
        data: draft,
    });

    return updated ? buildConfirmation(context, draft) : localizedResponse(context.user.lang, labels.expired);
}

function buildConfirmation(context: ConversationPhotoContext, draft: FoodDraft): ConversationResponse {
    const lang = context.user.lang;
    const callback = `${FOOD_CONFIRM_CALLBACK_PREFIX}${context.state.id}`;

    return {
        ...localizedResponse(lang, labels.confirmation, {
            calories: draft.calories,
            protein: draft.protein,
            fat: draft.fat,
            carbohydrates: draft.carbohydrates,
            description: formatDescription(lang, draft),
        }),
        sensitive: true,
        replyMarkup: {inline_keyboard: [[localizedButton(lang, labels.confirm, callback)]]},
    };
}

async function handleConfirmation(context: ConversationCallbackContext): Promise<ConversationResponse> {
    const {user} = context;
    const callback = `${FOOD_CONFIRM_CALLBACK_PREFIX}${context.state.id}`;
    if (context.callbackData !== callback || user.clientId == null) {
        return localizedResponse(user.lang, labels.expired);
    }

    const saved = await foodLogRepository.confirm(user.chatId, user.clientId, context.state.id);
    log('[telegram.food] Confirmation processed', {conversationId: context.state.id, saved});

    return {...localizedResponse(user.lang, saved ? labels.saved : labels.expired), removeReplyMarkup: true};
}

async function discardDraft(state: TgConversationStateRow): Promise<void> {
    await foodLogRepository.discardDraft(state.id);
    log('[telegram.food] Draft discarded', {conversationId: state.id});
}

function formatDescription(lang: string, draft: FoodDraft): string {
    if (!draft.comment) {
        return draft.description;
    }

    const comment = localizedResponse(lang, labels.comment, {comment: draft.comment});

    return `${draft.description}\n\n${comment.text}`;
}
