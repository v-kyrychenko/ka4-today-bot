import {BadRequestError} from '#app/shared/errors/index.js';
import {jsonResponse, parseRequiredPositiveIntegerPathParam} from '#app/shared/http/apiHelpers.js';
import {parseJsonBody} from '#app/shared/http/requestBody.js';
import {parseApiInput} from '#app/shared/http/validation.js';
import type {AuthenticatedCoachContext} from '#app/modules/coach/auth/application/withAuthenticatedCoach.js';
import {saveWorkoutPlan} from '#app/modules/coach/workouts/application/saveWorkoutPlan.js';
import {workoutPlanInputSchema} from '#app/modules/coach/workouts/domain/workoutPlan.js';

export async function handleWorkoutPlanPut(context: AuthenticatedCoachContext) {
    const workoutId = parseRequiredPositiveIntegerPathParam(context.event, 'workoutId');

    if (!Number.isSafeInteger(workoutId)) {
        throw new BadRequestError("Path param 'workoutId' must be a safe positive integer");
    }

    const input = parseApiInput(parseJsonBody<unknown>(context.event), workoutPlanInputSchema);
    const plan = await saveWorkoutPlan({coachId: context.coach.id, workoutId, input});

    return jsonResponse(200, plan);
}
