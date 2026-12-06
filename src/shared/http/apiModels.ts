import {z} from 'zod';

export interface IntegerQueryOptions {
    defaultValue: number;
    min: number;
    max: number;
    name: string;
}

export function requiredPathParamSchema(name: string) {
    const error = `Path param '${name}' is required`;

    return z.string({error}).min(1, {error});
}

export function positiveIntegerPathParamSchema(name: string) {
    const error = `Path param '${name}' must be a positive integer`;

    return requiredPathParamSchema(name)
        .transform(Number)
        .pipe(z.number({error}).refine((value) => Number.isInteger(value) && value > 0, {error}));
}

export function integerQuerySchema(options: IntegerQueryOptions) {
    const error = `Query param '${options.name}' must be an integer between ${options.min} and ${options.max}`;

    return z.preprocess(
        (value) => (value === undefined || value === '' ? options.defaultValue : Number(value)),
        z.number({error}).refine(Number.isInteger, {error}).min(options.min, {error}).max(options.max, {error}),
    );
}
