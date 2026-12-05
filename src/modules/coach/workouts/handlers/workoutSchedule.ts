import {jsonResponse, parseRequiredPositiveIntegerPathParam} from '#app/shared/http/apiHelpers.js';
import {parseRequestBody} from '#app/shared/http/requestBody.js';
import type {AuthenticatedCoachContext} from '#app/modules/coach/auth/application/withAuthenticatedCoach.js';
import {saveWorkoutSchedule} from '#app/modules/coach/workouts/application/saveWorkoutSchedule.js';
import {workoutScheduleInputSchema} from '#app/modules/coach/workouts/domain/workoutSchedule.js';

export async function handleWorkoutSchedulePut(context: AuthenticatedCoachContext) {
    const clientId = parseRequiredPositiveIntegerPathParam(context.event, 'clientId');
    const input = parseRequestBody(context.event, workoutScheduleInputSchema);
    const result = await saveWorkoutSchedule({coachId: context.coach.id, clientId, input});
    return jsonResponse(200, result);
}
