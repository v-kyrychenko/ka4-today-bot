import {APP_TIMEZONE} from '#app/app/config/constants.js';
import {toIsoDateInTimeZone} from '#app/shared/utils/dateUtils.js';
import type {WorkoutSessionListRequest} from '#app/modules/coach/workouts/domain/workoutSession.js';
import {workoutSessionRepository} from '#app/modules/coach/workouts/repository/workoutSessionRepository.js';

export async function listWorkoutSessions(request: WorkoutSessionListRequest) {
    const {from, to} = request.query;
    const defaultDate = from === undefined && to === undefined
        ? toIsoDateInTimeZone(new Date(), APP_TIMEZONE)
        : undefined;
    const lastDate = to ?? defaultDate;
    const end = lastDate === undefined ? undefined : Temporal.PlainDate.from(lastDate).add({days: 1}).toString();

    return workoutSessionRepository.findAll({
        coachId: request.coachId,
        clientId: request.query.clientId,
        statuses: request.query.status,
        order: request.query.order,
        start: from ?? defaultDate,
        end,
        page: request.page,
        size: request.size,
    });
}
