import {jsonResponse} from '#app/shared/http/apiHelpers.js';
import {parseJsonBody} from '#app/shared/http/requestBody.js';
import {parseApiInput} from '#app/shared/http/validation.js';
import type {AuthenticatedCoachContext} from '#app/modules/coach/auth/application/withAuthenticatedCoach.js';
import {saveWorkoutPlan} from '#app/modules/coach/workouts/application/saveWorkoutPlan.js';
import {workoutPlanInputSchema} from '#app/modules/coach/workouts/domain/workoutPlan.js';
import {parseWorkoutId} from './parseWorkoutId.js';

export async function handleWorkoutPlanPut(context: AuthenticatedCoachContext) {
    const workoutId = parseWorkoutId(context.event);
    const input = parseApiInput(parseJsonBody<unknown>(context.event), workoutPlanInputSchema);
    const plan = await saveWorkoutPlan({coachId: context.coach.id, workoutId, input});

    return jsonResponse(200, plan);
}
