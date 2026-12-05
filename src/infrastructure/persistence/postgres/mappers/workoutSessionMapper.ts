import type {workoutSession} from '#app/infrastructure/persistence/postgres/schema/workoutSession.js';
import type {GeneratedWorkoutSession} from '#app/modules/coach/workouts/domain/workoutSession.js';

export const workoutSessionMapper = {toRow};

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
