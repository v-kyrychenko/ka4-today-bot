import type {z} from 'zod';
import {BadRequestError} from '#app/shared/errors/index.js';

export function parseApiInput<T>(value: unknown, schema: z.ZodType<T>): T {
    const result = schema.safeParse(value);

    if (!result.success) {
        const issue = result.error.issues[0];
        const named = /^(Field|Query param|Path param) '/.test(issue.message);
        const field = issue.path.length > 0 && !named ? `Field '${issue.path.join('.')}': ` : '';

        throw new BadRequestError(`${field}${issue.message}`);
    }

    return result.data;
}
