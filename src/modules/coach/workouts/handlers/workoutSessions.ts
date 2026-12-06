import {paginatedJsonResponse, parsePagination} from '#app/shared/http/apiHelpers.js';
import {parseApiInput} from '#app/shared/http/validation.js';
import type {AuthenticatedCoachContext} from '#app/modules/coach/auth/application/withAuthenticatedCoach.js';
import {listWorkoutSessions} from '#app/modules/coach/workouts/application/listWorkoutSessions.js';
import {workoutSessionListQuerySchema} from '#app/modules/coach/workouts/domain/workoutSession.js';

export async function handleWorkoutSessionsGet(context: AuthenticatedCoachContext) {
    const query = parseApiInput(context.event.queryStringParameters ?? {}, workoutSessionListQuerySchema);
    const pagination = parsePagination(context.event);
    const result = await listWorkoutSessions({coachId: context.coach.id, query, ...pagination});

    return paginatedJsonResponse(result.items, result.total);
}
