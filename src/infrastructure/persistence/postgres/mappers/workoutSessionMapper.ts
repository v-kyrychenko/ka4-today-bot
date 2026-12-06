import {APP_TIMEZONE} from '#app/app/config/constants.js';
import type {workoutSession} from '#app/infrastructure/persistence/postgres/schema/workoutSession.js';
import {
    workoutSessionStatusSchema,
    type GeneratedWorkoutSession,
    type WorkoutSession,
} from '#app/modules/coach/workouts/domain/workoutSession.js';

export const workoutSessionMapper = {toRow, toAppModel};

function toAppModel(row: typeof workoutSession.$inferSelect): WorkoutSession {
    const scheduledAt = Temporal.PlainDateTime.from(row.scheduled_at.replace(' ', 'T'))
        .toZonedDateTime(APP_TIMEZONE)
        .toString({timeZoneName: 'never'});

    return {
        id: row.id,
        workoutScheduleId: row.workout_schedule_id,
        coachId: row.coach_id,
        clientId: row.client_id,
        scheduledAt,
        status: workoutSessionStatusSchema.parse(row.status),
        coachNotes: row.coach_notes,
        tags: [...row.tags],
    };
}

function toRow(session: GeneratedWorkoutSession): typeof workoutSession.$inferInsert {
    return {
        workout_schedule_id: session.workoutScheduleId,
        client_id: session.clientId,
        coach_id: session.coachId,
        scheduled_at: session.scheduledAt,
        status: session.status,
        tags: [...session.tags],
    };
}
