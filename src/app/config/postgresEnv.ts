import {z} from 'zod';
import {parseEnvironment} from './getEnvVar.js';

enum EnvironmentFlag {
    Enabled = 'true',
    Disabled = 'false',
}

export const postgresEnvironmentSchema = z.object({
    POSTGRES_HOST: z.string().min(1),
    POSTGRES_PORT: z.string().min(1).transform(Number).pipe(z.number().int().min(1).max(65535)),
    POSTGRES_DB: z.string().min(1),
    POSTGRES_USER: z.string().min(1),
    POSTGRES_PASSWORD: z.string().optional(),
    POSTGRES_SSL: z.enum(EnvironmentFlag)
        .or(z.literal(''))
        .default(EnvironmentFlag.Disabled)
        .transform((value) => value === EnvironmentFlag.Enabled),
});

export type PostgresEnvironment = z.infer<typeof postgresEnvironmentSchema>;

export const {POSTGRES_HOST, POSTGRES_PORT, POSTGRES_DB, POSTGRES_USER, POSTGRES_PASSWORD, POSTGRES_SSL} =
    parseEnvironment(postgresEnvironmentSchema);
