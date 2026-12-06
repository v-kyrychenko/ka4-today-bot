import {getHttpMethod, jsonResponse} from '#app/shared/http/apiHelpers.js';
import {toErrorResponse} from '#app/shared/http/errorResponse.js';
import {log, logError} from '#app/shared/logging/index.js';
import type {ApiGatewayHttpEvent, LambdaResponse} from '#app/shared/types/aws.js';

export type ApiAction = (event: ApiGatewayHttpEvent) => Promise<LambdaResponse>;

interface ApiRequestContext {
    readonly controller: string;
    readonly routeKey?: string;
    readonly method?: string;
    readonly path?: string;
}

interface ApiActionRequest {
    readonly event: ApiGatewayHttpEvent;
    readonly action: ApiAction | undefined;
    readonly context: ApiRequestContext;
}

export async function executeApiAction(request: ApiActionRequest): Promise<LambdaResponse> {
    const label = request.context.controller;
    const method = request.context.method ?? request.context.routeKey?.split(' ')[0] ?? getHttpMethod(request.event);
    const url = request.context.path ?? request.event.requestContext?.http?.path
        ?? request.context.routeKey?.slice(method.length + 1) ?? '';
    log(`### ${label}:start: ${method} request to url = ${url}, body = #hidden`);
    const startedAt = Date.now();

    let response: LambdaResponse;
    let requestError: unknown;

    try {
        response = request.action
            ? await request.action(request.event)
            : jsonResponse(405, {message: 'Method Not Allowed'});
    } catch (error) {
        requestError = error;
        response = toErrorResponse(error);
    }

    const duration = Date.now() - startedAt;
    const failed = response.statusCode >= 400;
    const outcome = failed ? 'api-level error: ' : '';
    const responseBody = failed ? response.body.replace(/\s+/g, ' ') : '#hidden';
    const message = `### ${label}:stop: ${outcome}${method} response from url = ${url},
    status = ${response.statusCode}, time = ${duration} ms, response = ${responseBody}`;

    if (failed) logError(message, requestError);
    else log(message);

    return response;
}
