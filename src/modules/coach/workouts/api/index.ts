import {API_VERSION} from '#app/app/config/constants.js';
import {withAppInitialization} from '#app/app/withAppInitialization.js';
import {createRouteKeyController} from '#app/shared/http/controllers/createRouteKeyController.js';
import {withAuthenticatedCoach} from '#app/modules/coach/auth/application/withAuthenticatedCoach.js';
import {
    handleWorkoutScheduleGet,
    handleWorkoutSchedulePut,
} from '#app/modules/coach/workouts/handlers/workoutSchedule.js';
import {handleWorkoutSessionGenerationPost} from '#app/modules/coach/workouts/handlers/workoutSessionGeneration.js';
import {
    handleWorkoutGetById,
    handleWorkoutSessionsGet,
} from '#app/modules/coach/workouts/handlers/workoutSessions.js';
import {handleWorkoutPlanPut} from '#app/modules/coach/workouts/handlers/workoutPlan.js';
import {handleWorkoutResultsPut} from '#app/modules/coach/workouts/handlers/workoutResults.js';

const routeHandler = createRouteKeyController('workouts', {
    [`GET /${API_VERSION}/workouts`]: withAuthenticatedCoach(handleWorkoutSessionsGet),
    [`GET /${API_VERSION}/workouts/{workoutId}`]: withAuthenticatedCoach(handleWorkoutGetById),

    [`PUT /${API_VERSION}/workouts/{workoutId}/plan`]: withAuthenticatedCoach(handleWorkoutPlanPut),
    [`PUT /${API_VERSION}/workouts/{workoutId}/results`]: withAuthenticatedCoach(handleWorkoutResultsPut),

    [`GET /${API_VERSION}/clients/{clientId}/schedule`]: withAuthenticatedCoach(handleWorkoutScheduleGet),
    [`PUT /${API_VERSION}/clients/{clientId}/schedule`]: withAuthenticatedCoach(handleWorkoutSchedulePut),

    [`POST /${API_VERSION}/workouts/generate`]: withAuthenticatedCoach(handleWorkoutSessionGenerationPost),
});

export const handler = withAppInitialization(routeHandler);
