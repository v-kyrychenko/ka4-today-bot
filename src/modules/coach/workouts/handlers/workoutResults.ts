import {jsonResponse} from '#app/shared/http/apiHelpers.js';
import {parseJsonBody} from '#app/shared/http/requestBody.js';
import {parseApiInput} from '#app/shared/http/validation.js';
import type {AuthenticatedCoachContext} from '#app/modules/coach/auth/application/withAuthenticatedCoach.js';
import {saveWorkoutResults} from '#app/modules/coach/workouts/application/saveWorkoutResults.js';
import {workoutResultsInputSchema} from '#app/modules/coach/workouts/domain/workoutResults.js';
import {parseWorkoutId} from './parseWorkoutId.js';

export async function handleWorkoutResultsPut(context: AuthenticatedCoachContext) {
    const workoutId = parseWorkoutId(context.event);
    const input = parseApiInput(parseJsonBody<unknown>(context.event), workoutResultsInputSchema);
    const results = await saveWorkoutResults({coachId: context.coach.id, workoutId, input});

    return jsonResponse(200, results);
}
