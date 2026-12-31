import {BadRequestError} from '#app/shared/errors/index.js';
import {parseRequiredPositiveIntegerPathParam} from '#app/shared/http/apiHelpers.js';
import type {ApiGatewayHttpEvent} from '#app/shared/types/aws.js';

export function parseWorkoutId(event: ApiGatewayHttpEvent): number {
    const workoutId = parseRequiredPositiveIntegerPathParam(event, 'workoutId');

    if (!Number.isSafeInteger(workoutId)) {
        throw new BadRequestError("Path param 'workoutId' must be a safe positive integer");
    }

    return workoutId;
}
