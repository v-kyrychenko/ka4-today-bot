import {and, asc, count, desc, eq, gt, gte, inArray, lt, lte, max} from 'drizzle-orm';
import type {NodePgDatabase} from 'drizzle-orm/node-postgres';
import {clientMapper} from '#app/infrastructure/persistence/postgres/mappers/clientMapper.js';
import {exerciseContentMapper, type ExerciseContentRow} from '#app/infrastructure/persistence/postgres/mappers/exerciseContentMapper.js';
import {plannedExerciseMapper} from '#app/infrastructure/persistence/postgres/mappers/plannedExerciseMapper.js';
import {performedExerciseMapper} from '#app/infrastructure/persistence/postgres/mappers/performedExerciseMapper.js';
import {workoutSessionMapper} from '#app/infrastructure/persistence/postgres/mappers/workoutSessionMapper.js';
import {workoutScheduleMapper} from '#app/infrastructure/persistence/postgres/mappers/workoutScheduleMapper.js';
import {client} from '#app/infrastructure/persistence/postgres/schema/client.js';
import {coachExercise} from '#app/infrastructure/persistence/postgres/schema/coachExercise.js';
import {plannedExercise} from '#app/infrastructure/persistence/postgres/schema/plannedExercise.js';
import {performedExercise} from '#app/infrastructure/persistence/postgres/schema/performedExercise.js';
import {workoutSchedule} from '#app/infrastructure/persistence/postgres/schema/workoutSchedule.js';
import {workoutSession} from '#app/infrastructure/persistence/postgres/schema/workoutSession.js';
import {getPostgresDb} from '#app/shared/persistence/postgres/postgresDb.js';
import {NotFoundError} from '#app/shared/errors/index.js';
import type {PlannedExercise} from '#app/shared/domain/plannedExercise.js';
import {
    WorkoutSessionStatus,
    type GeneratedWorkoutSession,
    type WorkoutExerciseDetails,
    type WorkoutSessionDetails,
    type WorkoutSessionListFilter,
    type WorkoutSessionListResult,
} from '#app/modules/coach/workouts/domain/workoutSession.js';

type SessionDatabase = Pick<NodePgDatabase, 'select' | 'insert' | 'delete'>;

export const workoutSessionRepository = {findAll, findById, findGenerationCandidates, insert, removeFutureNew};

const exerciseCatalogColumns = {
    name: coachExercise.name,
    instructions: coachExercise.instructions,
    images: coachExercise.images,
    video_url: coachExercise.video_url,
};

async function findAll(input: WorkoutSessionListFilter): Promise<WorkoutSessionListResult> {
    const direction = input.order === 'desc' ? desc : asc;
    const compareEnd = input.start === undefined ? lte : lt;
    const filter = and(
        eq(workoutSession.coach_id, input.coachId),
        eq(client.coach_id, input.coachId),
        input.start === undefined ? undefined : gte(workoutSession.scheduled_at, input.start),
        input.end === undefined ? undefined : compareEnd(workoutSession.scheduled_at, input.end),
        input.statuses === undefined ? undefined : inArray(workoutSession.status, [...input.statuses]),
        input.clientId === undefined ? undefined : eq(workoutSession.client_id, input.clientId),
    );

    const [summary] = await getPostgresDb()
        .select({total: count()})
        .from(workoutSession)
        .innerJoin(client, eq(client.id, workoutSession.client_id))
        .where(filter);

    const rows = await getPostgresDb()
        .select({
            session: workoutSession,
            client,
        })
        .from(workoutSession)
        .innerJoin(client, eq(client.id, workoutSession.client_id))
        .where(filter)
        .orderBy(
            direction(workoutSession.scheduled_at),
            direction(workoutSession.id),
        )
        .limit(input.size)
        .offset(input.page * input.size);

    return {
        items: rows.map((row) => ({
            ...workoutSessionMapper.toAppModel(row.session),
            client: clientMapper.toSummary(row.client),
        })),
        total: summary.total,
    };
}

async function findById(coachId: number, workoutId: number, lang?: string): Promise<WorkoutSessionDetails> {
    const rows = await findWorkoutWithPlan(coachId, workoutId);
    const [workout] = rows;

    if (!workout) {
        throw new NotFoundError('Workout not found');
    }

    return {
        ...workoutSessionMapper.toAppModel(workout.session),
        client: clientMapper.toSummary(workout.client),
        planed: rows.flatMap(({exercise, catalog}) => exercise && catalog
            ? [toWorkoutExerciseDetails(plannedExerciseMapper.toAppModel(exercise), catalog, lang)]
            : []),
        performed: await findPerformedExercises(coachId, workoutId, lang),
    };
}

async function findWorkoutWithPlan(coachId: number, workoutId: number) {
    return getPostgresDb()
        .select({
            session: workoutSession,
            client,
            exercise: plannedExercise,
            catalog: exerciseCatalogColumns,
        })
        .from(workoutSession)
        .innerJoin(client, eq(client.id, workoutSession.client_id))
        .leftJoin(plannedExercise, eq(plannedExercise.workout_session_id, workoutSession.id))
        .leftJoin(coachExercise, and(
            eq(coachExercise.id, plannedExercise.coach_exercise_id),
            eq(coachExercise.coach_id, workoutSession.coach_id),
        ))
        .where(ownedWorkoutFilter(coachId, workoutId))
        .orderBy(asc(plannedExercise.position));
}

async function findPerformedExercises(
    coachId: number,
    workoutId: number,
    lang?: string,
): Promise<WorkoutExerciseDetails[]> {
    const rows = await getPostgresDb()
        .select({
            exercise: performedExercise,
            catalog: exerciseCatalogColumns,
        })
        .from(workoutSession)
        .innerJoin(client, eq(client.id, workoutSession.client_id))
        .innerJoin(performedExercise, eq(performedExercise.workout_session_id, workoutSession.id))
        .innerJoin(coachExercise, and(
            eq(coachExercise.id, performedExercise.coach_exercise_id),
            eq(coachExercise.coach_id, workoutSession.coach_id),
        ))
        .where(ownedWorkoutFilter(coachId, workoutId))
        .orderBy(asc(performedExercise.id));

    return rows.map(({exercise, catalog}, index) => toWorkoutExerciseDetails({
        ...performedExerciseMapper.toAppModel(exercise),
        position: index + 1,
    }, catalog, lang));
}

function toWorkoutExerciseDetails(entry: PlannedExercise, catalog: ExerciseContentRow, lang?: string) {
    const {id, ...workoutValues} = entry;

    return {
        ...workoutValues,
        exercise: {
            id,
            ...exerciseContentMapper.toContent(catalog, lang),
        },
    };
}

function ownedWorkoutFilter(coachId: number, workoutId: number) {
    return and(
        eq(workoutSession.id, workoutId),
        eq(workoutSession.coach_id, coachId),
        eq(client.coach_id, coachId),
    );
}

async function findGenerationCandidates(coachId?: number) {
    const rows = await getPostgresDb()
        .select({
            schedule: workoutSchedule,
            coachId: client.coach_id,
            latestScheduledAt: max(workoutSession.scheduled_at),
        })
        .from(workoutSchedule)
        .innerJoin(client, eq(client.id, workoutSchedule.client_id))
        .leftJoin(workoutSession, eq(workoutSession.workout_schedule_id, workoutSchedule.id))
        .where(coachId === undefined ? undefined : eq(client.coach_id, coachId))
        .groupBy(workoutSchedule.id, client.coach_id);

    return rows.map((row) => ({
        ...row,
        schedule: workoutScheduleMapper.toAppModel(row.schedule),
    }));
}

async function insert(database: SessionDatabase, sessions: readonly GeneratedWorkoutSession[]): Promise<number> {
    if (sessions.length === 0) {
        return 0;
    }

    const rows = await database
        .insert(workoutSession)
        .values(sessions.map(workoutSessionMapper.toRow))
        .onConflictDoNothing({target: [workoutSession.workout_schedule_id, workoutSession.scheduled_at]})
        .returning({id: workoutSession.id});

    return rows.length;
}

async function removeFutureNew(database: SessionDatabase, scheduleIds: number[], now: string): Promise<void> {
    if (scheduleIds.length === 0) {
        return;
    }

    await database
        .delete(workoutSession)
        .where(and(
            inArray(workoutSession.workout_schedule_id, scheduleIds),
            eq(workoutSession.status, WorkoutSessionStatus.New),
            gt(workoutSession.scheduled_at, now),
        ));
}
