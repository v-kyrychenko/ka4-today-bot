import {and, eq, inArray} from 'drizzle-orm';
import {getPostgresDb} from '#app/infrastructure/persistence/postgres/postgresDb.js';
import {foodLog} from '#app/infrastructure/persistence/postgres/schema/foodLog.js';
import {client} from '#app/infrastructure/persistence/postgres/schema/client.js';
import {tgUser} from '#app/infrastructure/persistence/postgres/schema/tgUser.js';
import {tgConversationState} from '#app/infrastructure/persistence/postgres/schema/tgConversationState.js';
import {ClientStatus} from '#app/shared/domain/clientStatus.js';
import {nowIso} from '#app/shared/utils/dateUtils.js';
import {
    FOOD_LOGGING_TYPE,
    WAITING_CONFIRMATION,
    foodDraftSchema,
} from '#app/modules/telegram/features/foodLogging/foodLoggingModel.js';
import type {FoodDraft} from '#app/modules/telegram/features/foodLogging/foodLoggingModel.js';
import {CONVERSATION_STEP_COMPLETED} from '#app/modules/telegram/features/conversations/model.js';

export const foodLogRepository = {isEligible, confirm, discardDraft};

type Database = ReturnType<typeof getPostgresDb>;
type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];

function eligibleQuery(db: Database | Transaction, chatId: number, clientId: number) {
    return db
        .select({id: client.id})
        .from(client)
        .innerJoin(tgUser, eq(tgUser.client_id, client.id))
        .where(and(
            eq(tgUser.chat_id, chatId),
            eq(tgUser.is_active, true),
            eq(tgUser.is_bot, false),
            eq(client.id, clientId),
            inArray(client.status, [ClientStatus.Active, ClientStatus.Online]),
        ));
}

async function isEligible(chatId: number, clientId: number): Promise<boolean> {
    const rows = await eligibleQuery(getPostgresDb(), chatId, clientId).limit(1);

    return rows.length > 0;
}

async function confirm(chatId: number, clientId: number, conversationId: number): Promise<boolean> {
    return getPostgresDb().transaction(async (tx) => {
        const state = await findPendingDraft(tx, chatId, conversationId);
        const draft = foodDraftSchema.safeParse(state?.data);
        if (!draft.success || draft.data.clientId !== clientId) {
            return false;
        }
        const linked = await eligibleQuery(tx, chatId, clientId).for('update');
        if (!linked.length) {
            return false;
        }

        await saveConfirmedDraft(tx, chatId, draft.data);
        await tx
            .update(tgConversationState)
            .set({
                current_step: CONVERSATION_STEP_COMPLETED,
                is_active: false,
                data: {},
                updated_at: nowIso(),
            })
            .where(eq(tgConversationState.id, conversationId));

        return true;
    });
}

async function findPendingDraft(tx: Transaction, chatId: number, conversationId: number) {
    const [state] = await tx
        .select()
        .from(tgConversationState)
        .where(and(
            eq(tgConversationState.id, conversationId),
            eq(tgConversationState.chat_id, chatId),
            eq(tgConversationState.type, FOOD_LOGGING_TYPE),
            eq(tgConversationState.is_active, true),
            eq(tgConversationState.current_step, WAITING_CONFIRMATION),
        ))
        .for('update');

    return state && Date.parse(state.expires_at) > Date.now() ? state : undefined;
}

async function saveConfirmedDraft(tx: Transaction, chatId: number, draft: FoodDraft) {
    await tx
        .insert(foodLog)
        .values({
            client_id: draft.clientId,
            logged_at: draft.loggedAt,
            description: draft.description,
            comment: draft.comment,
            calories: draft.calories,
            protein: draft.protein,
            fat: draft.fat,
            carbohydrates: draft.carbohydrates,
            idempotency_key: `telegram:${chatId}:${draft.messageId}`,
        })
        .onConflictDoNothing({target: foodLog.idempotency_key});
}

async function discardDraft(conversationId: number): Promise<void> {
    await getPostgresDb()
        .update(tgConversationState)
        .set({data: {}, updated_at: nowIso()})
        .where(and(
            eq(tgConversationState.id, conversationId),
            eq(tgConversationState.type, FOOD_LOGGING_TYPE),
            eq(tgConversationState.is_active, false),
        ));
}
