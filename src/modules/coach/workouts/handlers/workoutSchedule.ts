import {jsonResponse, parseRequiredPositiveIntegerPathParam} from '../../../../shared/http/apiHelpers.js';
import {parseRequestBody} from '../../../../shared/http/requestBody.js';
import type {AuthenticatedCoachContext} from '../../auth/application/withAuthenticatedCoach.js';
import {saveWorkoutSchedule} from '../application/saveWorkoutSchedule.js';
import {workoutScheduleInputSchema} from '../domain/workoutSchedule.js';

export async function handleWorkoutSchedulePut(context: AuthenticatedCoachContext) {
    const clientId = parseRequiredPositiveIntegerPathParam(context.event, 'clientId');
    const input = parseRequestBody(context.event, workoutScheduleInputSchema);
    const result = await saveWorkoutSchedule({coachId: context.coach.id, clientId, input});
    return jsonResponse(200, result);
}
