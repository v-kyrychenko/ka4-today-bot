import {and, asc, eq, gte, inArray, lt} from 'drizzle-orm';
import type {SQL} from 'drizzle-orm';
import type {PgSelect} from 'drizzle-orm/pg-core';
import {APP_TIMEZONE} from '#app/app/config/constants.js';
import {ClientStatus} from '#app/shared/domain/clientStatus.js';
import {WorkoutSessionStatus, workoutSessionStatusSchema} from '#app/shared/domain/workoutSessionStatus.js';
import {getPostgresDb} from '#app/infrastructure/persistence/postgres/postgresDb.js';
import {exerciseContentMapper} from '#app/infrastructure/persistence/postgres/mappers/exerciseContentMapper.js';
import {plannedExerciseMapper} from '#app/infrastructure/persistence/postgres/mappers/plannedExerciseMapper.js';
import {client} from '#app/infrastructure/persistence/postgres/schema/client.js';
import {coachExercise} from '#app/infrastructure/persistence/postgres/schema/coachExercise.js';
import {plannedExercise} from '#app/infrastructure/persistence/postgres/schema/plannedExercise.js';
import {tgUser} from '#app/infrastructure/persistence/postgres/schema/tgUser.js';
import {workoutSession} from '#app/infrastructure/persistence/postgres/schema/workoutSession.js';
import {toIsoDateInTimeZone, toTimestampInTimeZone} from '#app/shared/utils/dateUtils.js';

export interface DailyWorkoutRecipient {
    readonly chatId: number;
    readonly workoutSessionIds: number[];
}

interface EligibleSessionFilter {
    readonly now: Date;
    readonly chatId?: number;
    readonly selection?: SQL;
}

export const dailyWorkoutRepository = {findRecipients, findForChat, findPlanForChat};

async function findRecipients(now = new Date()): Promise<DailyWorkoutRecipient[]> {
    const query = getPostgresDb()
        .select({
            chatId: tgUser.chat_id,
            sessionId: workoutSession.id,
        })
        .from(workoutSession)
        .$dynamic();

    const rows = await selectEligibleSessions(query, {now});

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

    const query = getPostgresDb()
        .select({
            id: workoutSession.id,
            tags: workoutSession.tags,
            scheduledAt: workoutSession.scheduled_at,
        })
        .from(workoutSession)
        .$dynamic();

    return selectEligibleSessions(query, {
        now,
        chatId,
        selection: sessionIds === undefined ? undefined : inArray(workoutSession.id, [...sessionIds]),
    });
}

export type DailyWorkoutPlan = NonNullable<Awaited<ReturnType<typeof findPlanForChat>>>;

async function findPlanForChat(chatId: number, lang: string, sessionId?: number, now = new Date()) {
    const rows = await selectPlanRows(chatId, sessionId, now);
    const [workout] = rows;

    return workout && {
        scheduledAt: workout.scheduledAt,
        status: workoutSessionStatusSchema.parse(workout.status),
        coachNotes: workout.coachNotes,
        exercises: rows.flatMap(({exercise, catalog}) => exercise && catalog
            ? [{
                ...plannedExerciseMapper.toAppModel(exercise),
                ...exerciseContentMapper.toContent(catalog, lang),
            }]
            : []),
    };
}

function selectPlanRows(chatId: number, sessionId: number | undefined, now: Date) {
    const db = getPostgresDb();
    const session = selectSession(chatId, sessionId, now);

    return db
        .select({
            scheduledAt: session.scheduledAt,
            status: session.status,
            coachNotes: session.coachNotes,
            exercise: plannedExercise,
            catalog: {
                name: coachExercise.name,
                instructions: coachExercise.instructions,
                images: coachExercise.images,
                video_url: coachExercise.video_url,
            },
        })
        .from(session)
        .leftJoin(plannedExercise, and(
            eq(plannedExercise.workout_session_id, session.id),
            eq(session.status, WorkoutSessionStatus.Planned),
        ))
        .leftJoin(coachExercise, and(
            eq(coachExercise.id, plannedExercise.coach_exercise_id),
            eq(coachExercise.coach_id, session.coachId),
        ))
        .orderBy(asc(plannedExercise.position));
}

function selectSession(chatId: number, sessionId: number | undefined, now: Date) {
    const selection = sessionId === undefined
        ? gte(workoutSession.scheduled_at, toTimestampInTimeZone(now, APP_TIMEZONE))
        : eq(workoutSession.id, sessionId);

    const query = getPostgresDb()
        .select({
            id: workoutSession.id,
            coachId: workoutSession.coach_id,
            status: workoutSession.status,
            scheduledAt: workoutSession.scheduled_at,
            coachNotes: workoutSession.coach_notes,
        })
        .from(workoutSession)
        .$dynamic();

    return selectEligibleSessions(query, {now, chatId, selection})
        .limit(1)
        .as('daily_workout');
}

function selectEligibleSessions<T extends PgSelect>(query: T, filter: EligibleSessionFilter) {
    const chat = filter.chatId === undefined ? undefined : eq(tgUser.chat_id, filter.chatId);

    return query
        .innerJoin(client, eq(client.id, workoutSession.client_id))
        .innerJoin(tgUser, eq(tgUser.client_id, client.id))
        .where(and(
            eligibleToday(filter.now),
            chat,
            filter.selection,
        ))
        .orderBy(asc(workoutSession.scheduled_at), asc(workoutSession.id));
}

function eligibleToday(now: Date) {
    const today = Temporal.PlainDate.from(toIsoDateInTimeZone(now, APP_TIMEZONE));

    return and(
        gte(workoutSession.scheduled_at, today.toString()),
        lt(workoutSession.scheduled_at, today.add({days: 1}).toString()),
        inArray(workoutSession.status, [WorkoutSessionStatus.New, WorkoutSessionStatus.Planned]),
        inArray(client.status, [ClientStatus.Active, ClientStatus.Online]),
        eq(tgUser.is_active, true),
        eq(workoutSession.coach_id, client.coach_id),
    );
}
