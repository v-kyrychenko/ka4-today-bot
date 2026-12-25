import {API_VERSION} from '#app/app/config/constants.js';
import {withAppInitialization} from '#app/app/withAppInitialization.js';
import {createRouteKeyController} from '#app/shared/http/controllers/createRouteKeyController.js';
import {withAuthenticatedCoach} from '#app/modules/coach/auth/application/withAuthenticatedCoach.js';
import {
    handleAuthenticatedClientsList,
    handleClientsCreate,
    handleClientsGet,
    handleClientsUpdate,
} from '#app/modules/coach/clients/handlers/clients.js';

const routeHandler = createRouteKeyController('api', {
    [`GET /${API_VERSION}/clients`]: withAuthenticatedCoach(handleAuthenticatedClientsList),
    [`GET /${API_VERSION}/clients/{clientId}`]: withAuthenticatedCoach(handleClientsGet),
    [`POST /${API_VERSION}/clients`]: withAuthenticatedCoach(handleClientsCreate),
    [`PUT /${API_VERSION}/clients/{clientId}`]: withAuthenticatedCoach(handleClientsUpdate),
});

export const handler = withAppInitialization(routeHandler);
