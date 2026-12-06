import {z} from 'zod';
import {PAGINATION_DEFAULT_LIMIT, PAGINATION_MAX_LIMIT} from '#app/app/config/constants.js';
import {integerQuerySchema} from '#app/shared/http/apiModels.js';
import type {ApiGatewayHttpEvent} from '#app/shared/types/aws.js';
import {parseApiInput} from '#app/shared/http/validation.js';

export const paginationQuerySchema = z.object({
    page: integerQuerySchema({defaultValue: 0, min: 0, max: Number.MAX_SAFE_INTEGER, name: 'page'}),
    size: integerQuerySchema({defaultValue: PAGINATION_DEFAULT_LIMIT, min: 1, max: PAGINATION_MAX_LIMIT, name: 'size'}),
});

export type PaginationQuery = z.infer<typeof paginationQuerySchema>;

export type PageRequest<TCursor> = {
    limit: number;
    cursor?: TCursor;
};

export function parsePageRequest<TCursor>(
    event: ApiGatewayHttpEvent,
    options: {
        defaultLimit: number;
        maxLimit: number;
        parseCursor: (value?: string) => TCursor | undefined;
    },
): PageRequest<TCursor> {
    const limit = parseApiInput(
        event.queryStringParameters?.limit,
        integerQuerySchema({
            defaultValue: options.defaultLimit,
            min: 1,
            max: options.maxLimit,
            name: 'limit',
        }),
    );
    const cursor = options.parseCursor(event.queryStringParameters?.cursor);

    return {
        limit,
        cursor,
    };
}
