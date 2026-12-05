import {withAppInitialization} from '#app/app/withAppInitialization.js';
import {createRouteKeyController} from '#app/shared/http/controllers/createRouteKeyController.js';
import {handleBodyMeasurementsCreate} from '#app/modules/telegram/handlers/bodyMeasurements.js';

const routeHandler = createRouteKeyController('telegram-api', {
    'POST /tg/body-measurements': handleBodyMeasurementsCreate,
});

export const handler = withAppInitialization(routeHandler);
