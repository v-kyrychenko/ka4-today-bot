import {z} from 'zod';

declare const process: {
    env: Record<string, string | undefined>;
};

export function getEnvVar(name: string, required = true): string | undefined {
    const schema = required ? z.string().min(1) : z.string().optional();
    const result = schema.safeParse(process.env[name]);

    if (!result.success) {
        throw new Error(`Missing required environment variable: ${name}`);
    }

    return result.data;
}

export function parseEnvironment<T>(schema: z.ZodType<T>): T {
    const result = schema.safeParse(process.env);

    if (!result.success) {
        const names = result.error.issues.map((issue) => issue.path.join('.'));

        throw new Error(`Invalid environment configuration: ${names.join(', ')}`);
    }

    return result.data;
}
