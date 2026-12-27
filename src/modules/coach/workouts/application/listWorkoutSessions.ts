import {APP_TIMEZONE} from '#app/app/config/constants.js';
import {toIsoDateInTimeZone} from '#app/shared/utils/dateUtils.js';
import type {WorkoutSessionListRequest} from '#app/modules/coach/workouts/domain/workoutSession.js';
import {workoutSessionRepository} from '#app/modules/coach/workouts/repository/workoutSessionRepository.js';

export async function listWorkoutSessions(request: WorkoutSessionListRequest) {
    const from = request.query.from ?? request.query.to ?? toIsoDateInTimeZone(new Date(), APP_TIMEZONE);
    const to = request.query.to ?? from;
    const nextDate = Temporal.PlainDate.from(to).add({days: 1}).toString();

    return workoutSessionRepository.findAll({
        coachId: request.coachId,
        clientId: request.query.clientId,
        statuses: request.query.status,
        order: request.query.order,
        start: from,
        end: nextDate,
        page: request.page,
        size: request.size,
    });
}
