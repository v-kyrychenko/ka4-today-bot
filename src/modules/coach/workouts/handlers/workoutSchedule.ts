import {jsonResponse, parseRequiredPositiveIntegerPathParam} from '#app/shared/http/apiHelpers.js';
import {parseJsonBody} from '#app/shared/http/requestBody.js';
import {parseApiInput} from '#app/shared/http/validation.js';
import type {AuthenticatedCoachContext} from '#app/modules/coach/auth/application/withAuthenticatedCoach.js';
import {getWorkoutSchedule} from '#app/modules/coach/workouts/application/getWorkoutSchedule.js';
import {saveWorkoutSchedule} from '#app/modules/coach/workouts/application/saveWorkoutSchedule.js';
import {workoutSchedulesInputSchema} from '#app/modules/coach/workouts/domain/workoutSchedule.js';

export async function handleWorkoutScheduleGet(context: AuthenticatedCoachContext) {
    const clientId = parseRequiredPositiveIntegerPathParam(context.event, 'clientId');
    const schedules = await getWorkoutSchedule(context.coach.id, clientId);

    return jsonResponse(200, schedules);
}

export async function handleWorkoutSchedulePut(context: AuthenticatedCoachContext) {
    const clientId = parseRequiredPositiveIntegerPathParam(context.event, 'clientId');
    const input = parseApiInput(parseJsonBody<unknown>(context.event), workoutSchedulesInputSchema);
    const result = await saveWorkoutSchedule({coachId: context.coach.id, clientId, input});

    return jsonResponse(200, result);
}
