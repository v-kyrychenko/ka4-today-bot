import {jsonResponse, paginatedJsonResponse, parsePagination} from '#app/shared/http/apiHelpers.js';
import {parseApiInput} from '#app/shared/http/validation.js';
import type {AuthenticatedCoachContext} from '#app/modules/coach/auth/application/withAuthenticatedCoach.js';
import {getWorkoutById} from '#app/modules/coach/workouts/application/getWorkout.js';
import {listWorkoutSessions} from '#app/modules/coach/workouts/application/listWorkoutSessions.js';
import {
    workoutSessionDetailsQuerySchema,
    workoutSessionListQuerySchema,
} from '#app/modules/coach/workouts/domain/workoutSession.js';
import {parseWorkoutId} from './parseWorkoutId.js';

export async function handleWorkoutSessionsGet(context: AuthenticatedCoachContext) {
    const query = parseApiInput(context.event.queryStringParameters ?? {}, workoutSessionListQuerySchema);
    const pagination = parsePagination(context.event);
    const result = await listWorkoutSessions({coachId: context.coach.id, query, ...pagination});

    return paginatedJsonResponse(result.items, result.total);
}

export async function handleWorkoutGetById(context: AuthenticatedCoachContext) {
    const workoutId = parseWorkoutId(context.event);
    const query = parseApiInput(context.event.queryStringParameters ?? {}, workoutSessionDetailsQuerySchema);

    return jsonResponse(200, await getWorkoutById(context.coach.id, workoutId, query.lang));
}
