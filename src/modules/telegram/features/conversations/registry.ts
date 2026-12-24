import {
    bodyMeasurementsConversation,
} from '#app/modules/telegram/features/measurements/bodyMeasurementsConversation.js';
import {foodLoggingConversation} from '#app/modules/telegram/features/foodLogging/foodLoggingConversation.js';
import type {ConversationDefinition} from './model.js';

const conversationDefinitions: ConversationDefinition[] = [bodyMeasurementsConversation, foodLoggingConversation];

export function getConversationDefinition(type: string): ConversationDefinition | null {
    return conversationDefinitions.find((item) => item.type === type) ?? null;
}
