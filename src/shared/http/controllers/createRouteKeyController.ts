import {getHttpMethod} from '#app/shared/http/apiHelpers.js';
import type {ApiGatewayHttpEvent, LambdaResponse} from '#app/shared/types/aws.js';

import {executeApiAction, type ApiAction} from './executeApiAction.js';

export type RouteKeyMap = Record<string, ApiAction>;

export function createRouteKeyController(controllerName: string, routes: RouteKeyMap): ApiAction {
    return async (event: ApiGatewayHttpEvent): Promise<LambdaResponse> => {
        const routeKey = buildRouteKey(event);
        const context = {controller: controllerName, routeKey};

        return executeApiAction({event, action: routes[routeKey], context});
    };
}

function buildRouteKey(event: ApiGatewayHttpEvent): string {
    const routeKey = event.requestContext?.routeKey;

    if (routeKey) {
        return routeKey;
    }

    const method = getHttpMethod(event);
    const path = event.requestContext?.http?.path ?? '';

    return `${method} ${path}`;
}
