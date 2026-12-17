import {BaseRoute} from './BaseRoute.js';
import {WORKOUT_LOGGING_END_ROUTE, WORKOUT_LOGGING_START_ROUTE} from './constants.js';

/** @deprecated Keeps legacy commands silent without starting a conversation. */
export class WorkoutLoggingRoute extends BaseRoute {
    readonly routeId = WORKOUT_LOGGING_START_ROUTE;

    shouldSendProcessingNotice(): boolean {
        return false;
    }

    execute(): Promise<void> {
        return Promise.resolve();
    }
}
