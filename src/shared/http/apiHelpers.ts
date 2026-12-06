import {paginationQuerySchema, type PaginationQuery} from '#app/shared/pagination/pageRequest.js';
import type {ApiGatewayHttpEvent, LambdaResponse} from '#app/shared/types/aws.js';
import {integerQuerySchema, positiveIntegerPathParamSchema, requiredPathParamSchema} from './apiModels.js';
import type {IntegerQueryOptions} from './apiModels.js';
import {parseApiInput} from './validation.js';

export function getHttpMethod(event: ApiGatewayHttpEvent): string {
    return event.requestContext?.http?.method ?? 'GET';
}

export function getPathParam(event: ApiGatewayHttpEvent, name: string): string {
    return parseApiInput(event.pathParameters?.[name], requiredPathParamSchema(name));
}

export function parseRequiredPositiveIntegerPathParam(event: ApiGatewayHttpEvent, name: string): number {
    return parseApiInput(event.pathParameters?.[name], positiveIntegerPathParamSchema(name));
}

export function getQueryParam(event: ApiGatewayHttpEvent, name: string): string | undefined {
    return event.queryStringParameters?.[name];
}

export function parseOptionalInteger(value: string | undefined, options: IntegerQueryOptions): number {
    return parseApiInput(value, integerQuerySchema(options));
}

export function parsePagination(event: ApiGatewayHttpEvent): PaginationQuery {
    return parseApiInput(event.queryStringParameters ?? {}, paginationQuerySchema);
}

export function jsonResponse(statusCode: number, body: unknown): LambdaResponse {
    return {statusCode, body: JSON.stringify(body)};
}

export function paginatedJsonResponse(items: readonly unknown[], total: number): LambdaResponse {
    return {
        ...jsonResponse(200, items),
        headers: {'X-Total-Count': String(total)},
    };
}
