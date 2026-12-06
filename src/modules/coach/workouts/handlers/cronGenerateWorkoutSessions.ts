import {withAppInitialization} from '#app/app/withAppInitialization.js';
import {log, logError} from '#app/shared/logging/index.js';
import {extendWorkoutSessionHorizon} from '#app/modules/coach/workouts/application/extendWorkoutSessionHorizon.js';

export const handler = withAppInitialization(async (): Promise<void> => {
    log('[workout.generation] Started');

    try {
        log('[workout.generation] Finished', await extendWorkoutSessionHorizon());
    } catch (error) {
        logError('[workout.generation] Failed', error);

        throw error;
    }
});
