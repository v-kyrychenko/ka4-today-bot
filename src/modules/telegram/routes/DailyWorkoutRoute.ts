import {DAILY_WORKOUT_ROUTE} from './constants.js';
import {BaseRoute} from './BaseRoute.js';

/** @deprecated Manual workout generation is disabled; /daily_workout is reserved for future features. */
export class DailyWorkoutRoute extends BaseRoute {
    canHandle(text: string | null): boolean {
        return text === DAILY_WORKOUT_ROUTE;
    }

    shouldSendProcessingNotice(): boolean {
        return false;
    }

    execute(): Promise<void> {
        return Promise.resolve();
    }
}
