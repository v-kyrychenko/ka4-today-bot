import {jsonResponse} from '#app/shared/http/apiHelpers.js';
import type {AuthenticatedCoachContext} from '#app/modules/coach/auth/application/withAuthenticatedCoach.js';
import {extendWorkoutSessionHorizon} from '#app/modules/coach/workouts/application/extendWorkoutSessionHorizon.js';

export async function handleWorkoutSessionGenerationPost(context: AuthenticatedCoachContext) {
    const result = await extendWorkoutSessionHorizon({coachId: context.coach.id});

    return jsonResponse(200, result);
}
