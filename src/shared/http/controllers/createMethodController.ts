import {getHttpMethod} from '#app/shared/http/apiHelpers.js';
import type {ApiGatewayHttpEvent, LambdaResponse} from '#app/shared/types/aws.js';
import {executeApiAction, type ApiAction} from './executeApiAction.js';

export type {ApiAction} from './executeApiAction.js';
export type MethodMap = Partial<Record<string, ApiAction>>;

export function createMethodController(controllerName: string, methods: MethodMap): ApiAction {
    return async (event: ApiGatewayHttpEvent): Promise<LambdaResponse> => {
        const method = getHttpMethod(event);
        const context = {controller: controllerName, method, path: event.requestContext?.http?.path};

        return executeApiAction({event, action: methods[method], context});
    };
}
