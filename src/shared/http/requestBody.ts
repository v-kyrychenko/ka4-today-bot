import type {z} from 'zod';
import type {ApiGatewayHttpEvent} from '#app/shared/types/aws.js';
import {BadRequestError} from '#app/shared/errors/index.js';
import {parseApiInput} from './validation.js';

export function parseRequestBody<T>(event: ApiGatewayHttpEvent, schema: z.ZodType<T>): T {
    const body = parseJsonBody<unknown>(event);

    if (!body || typeof body !== 'object' || Array.isArray(body)) {
        throw new BadRequestError('Request body must be a JSON object');
    }

    return parseApiInput(body, schema);
}

export function parseJsonBody<T>(event: ApiGatewayHttpEvent): T {
    if (!event.body) {
        throw new BadRequestError('Request body is required');
    }

    try {
        return JSON.parse(event.body) as T;
    } catch {
        throw new BadRequestError('Request body must be valid JSON');
    }
}
