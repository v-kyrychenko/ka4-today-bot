import {and, asc, eq, gte, inArray, lt} from 'drizzle-orm';
import {APP_TIMEZONE} from '#app/app/config/constants.js';
import {CLIENT_STATUS_ACTIVE, CLIENT_STATUS_ONLINE} from '#app/modules/coach/clients/domain/client.js';
import {WorkoutSessionStatus, workoutSessionStatusSchema} from '#app/modules/coach/workouts/domain/workoutSession.js';
import {getPostgresDb} from '#app/infrastructure/persistence/postgres/postgresDb.js';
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

export const dailyWorkoutRepository = {findRecipients, findForChat, findPlanForChat};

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
            scheduledAt: workoutSession.scheduled_at,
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

export type DailyWorkoutPlan = NonNullable<Awaited<ReturnType<typeof findPlanForChat>>>;

async function findPlanForChat(chatId: number, sessionId?: number, now = new Date()) {
    const rows = await selectPlanRows(chatId, sessionId, now);
    const [workout] = rows;

    return workout && {
        scheduledAt: workout.scheduledAt,
        status: workoutSessionStatusSchema.parse(workout.status),
        coachNotes: workout.coachNotes,
        exercises: rows.flatMap(({exercise, catalog}) => exercise && catalog
            ? [{...plannedExerciseMapper.toAppModel(exercise), ...catalog}]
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
                videoUrl: coachExercise.video_url,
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

    return getPostgresDb()
        .select({
            id: workoutSession.id,
            coachId: workoutSession.coach_id,
            status: workoutSession.status,
            scheduledAt: workoutSession.scheduled_at,
            coachNotes: workoutSession.coach_notes,
        })
        .from(workoutSession)
        .innerJoin(client, eq(client.id, workoutSession.client_id))
        .innerJoin(tgUser, eq(tgUser.client_id, client.id))
        .where(and(eligibleToday(now), eq(tgUser.chat_id, chatId), selection))
        .orderBy(asc(workoutSession.scheduled_at), asc(workoutSession.id))
        .limit(1)
        .as('daily_workout');
}

function eligibleToday(now: Date) {
    const today = Temporal.PlainDate.from(toIsoDateInTimeZone(now, APP_TIMEZONE));

    return and(
        gte(workoutSession.scheduled_at, today.toString()),
        lt(workoutSession.scheduled_at, today.add({days: 1}).toString()),
        inArray(workoutSession.status, [WorkoutSessionStatus.New, WorkoutSessionStatus.Planned]),
        inArray(client.status, [CLIENT_STATUS_ACTIVE, CLIENT_STATUS_ONLINE]),
        eq(tgUser.is_active, true),
        eq(workoutSession.coach_id, client.coach_id),
    );
}
