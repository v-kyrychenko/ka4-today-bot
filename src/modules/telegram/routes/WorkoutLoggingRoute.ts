import {BaseRoute} from './BaseRoute.js';
import {WORKOUT_LOGGING_END_ROUTE, WORKOUT_LOGGING_START_ROUTE} from './constants.js';

/** @deprecated Keeps legacy commands silent without starting a conversation. */
export class WorkoutLoggingRoute extends BaseRoute {
    canHandle(text: string | null): boolean {
        return text === WORKOUT_LOGGING_START_ROUTE || text === WORKOUT_LOGGING_END_ROUTE;
    }

    shouldSendProcessingNotice(): boolean {
        return false;
    }

    execute(): Promise<void> {
        return Promise.resolve();
    }
}
