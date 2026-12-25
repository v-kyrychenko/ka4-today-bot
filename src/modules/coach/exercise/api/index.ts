import {API_VERSION} from '#app/app/config/constants.js';
import {withAppInitialization} from '#app/app/withAppInitialization.js';
import {createRouteKeyController} from '#app/shared/http/controllers/createRouteKeyController.js';
import {handleExerciseGet} from '#app/modules/coach/exercise/handlers/exercise.js';
import {withAuthenticatedCoach} from '#app/modules/coach/auth/application/withAuthenticatedCoach.js';

const routeHandler = createRouteKeyController('api', {
    [`GET /${API_VERSION}/exercises`]: withAuthenticatedCoach(handleExerciseGet),
});

export const handler = withAppInitialization(routeHandler);
