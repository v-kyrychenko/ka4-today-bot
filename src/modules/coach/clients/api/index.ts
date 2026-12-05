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
    'GET /clients': withAuthenticatedCoach(handleAuthenticatedClientsList),
    'GET /coaches/{id}/clients/{clientId}': handleClientsGet,
    'POST /coaches/{id}/clients': handleClientsCreate,
    'PUT /coaches/{id}/clients/{clientId}': handleClientsUpdate,
});

export const handler = withAppInitialization(routeHandler);
