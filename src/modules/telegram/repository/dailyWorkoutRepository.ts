import {and, asc, eq, gte, inArray, lt} from 'drizzle-orm';
import {APP_TIMEZONE} from '#app/app/config/constants.js';
import {CLIENT_STATUS_ACTIVE, CLIENT_STATUS_ONLINE} from '#app/modules/coach/clients/domain/client.js';
import {WorkoutSessionStatus} from '#app/modules/coach/workouts/domain/workoutSession.js';
import {getPostgresDb} from '#app/infrastructure/persistence/postgres/postgresDb.js';
import {client} from '#app/infrastructure/persistence/postgres/schema/client.js';
import {tgUser} from '#app/infrastructure/persistence/postgres/schema/tgUser.js';
import {workoutSession} from '#app/infrastructure/persistence/postgres/schema/workoutSession.js';
import {toIsoDateInTimeZone} from '#app/shared/utils/dateUtils.js';

export interface DailyWorkoutRecipient {
    readonly chatId: number;
    readonly workoutSessionIds: number[];
}

export const dailyWorkoutRepository = {findRecipients, findForChat};

async function findRecipients(now = new Date()): Promise<DailyWorkoutRecipient[]> {
    const rows = await getPostgresDb()
        .select({
            chatId: tgUser.chat_id,
            sessionId: workoutSession.id,
        })
        .from(workoutSession)
        .innerJoin(client, eq(client.id, workoutSession.client_id))
        .innerJoin(tgUser, eq(tgUser.client_id, client.id))
        .where(eligibleToday(now))
        .orderBy(asc(workoutSession.scheduled_at), asc(workoutSession.id));

    const recipients = new Map<number, DailyWorkoutRecipient>();

    for (const row of rows) {
        const recipient = recipients.get(row.chatId) ?? {chatId: row.chatId, workoutSessionIds: []};
        recipient.workoutSessionIds.push(row.sessionId);
        recipients.set(row.chatId, recipient);
    }

    return [...recipients.values()];
}

async function findForChat(chatId: number, sessionIds?: readonly number[], now = new Date()) {
    if (sessionIds?.length === 0) {
        return [];
    }

    return getPostgresDb()
        .select({
            id: workoutSession.id,
            tags: workoutSession.tags,
        })
        .from(workoutSession)
        .innerJoin(client, eq(client.id, workoutSession.client_id))
        .innerJoin(tgUser, eq(tgUser.client_id, client.id))
        .where(and(
            eligibleToday(now),
            eq(tgUser.chat_id, chatId),
            sessionIds === undefined ? undefined : inArray(workoutSession.id, [...sessionIds]),
        ))
        .orderBy(asc(workoutSession.scheduled_at), asc(workoutSession.id));
}

function eligibleToday(now: Date) {
    const today = Temporal.PlainDate.from(toIsoDateInTimeZone(now, APP_TIMEZONE));

    return and(
        gte(workoutSession.scheduled_at, today.toString()),
        lt(workoutSession.scheduled_at, today.add({days: 1}).toString()),
        inArray(workoutSession.status, [WorkoutSessionStatus.New, WorkoutSessionStatus.Planned]),
        inArray(client.status, [CLIENT_STATUS_ACTIVE, CLIENT_STATUS_ONLINE]),
        eq(tgUser.is_active, true),
    );
}
