import {withAppInitialization} from '#app/app/withAppInitialization.js';
import {createRouteKeyController} from '#app/shared/http/controllers/createRouteKeyController.js';
import {withAuthenticatedCoach} from '#app/modules/coach/auth/application/withAuthenticatedCoach.js';
import {handleWorkoutSchedulePut} from '#app/modules/coach/workouts/handlers/workoutSchedule.js';
import {handleWorkoutSessionGenerationPost} from '#app/modules/coach/workouts/handlers/workoutSessionGeneration.js';
import {handleWorkoutSessionsGet} from '#app/modules/coach/workouts/handlers/workoutSessions.js';

const routeHandler = createRouteKeyController('workouts', {
    'GET /v1/workouts': withAuthenticatedCoach(handleWorkoutSessionsGet),

    'PUT /v1/clients/{clientId}/schedule': withAuthenticatedCoach(handleWorkoutSchedulePut),

    'POST /v1/workouts/generate': withAuthenticatedCoach(handleWorkoutSessionGenerationPost),
});

export const handler = withAppInitialization(routeHandler);
