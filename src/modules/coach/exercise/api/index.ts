import {withAppInitialization} from '#app/app/withAppInitialization.js';
import {createRouteKeyController} from '#app/shared/http/controllers/createRouteKeyController.js';
import {handleExerciseGet} from '#app/modules/coach/exercise/handlers/exercise.js';

const routeHandler = createRouteKeyController('api', {
    'GET /exercises': handleExerciseGet,
});

export const handler = withAppInitialization(routeHandler);
