import {z} from 'zod';
import {parseEnvironment} from './getEnvVar.js';

export {getEnvVar} from './getEnvVar.js';
export {
    POSTGRES_HOST,
    POSTGRES_PORT,
    POSTGRES_DB,
    POSTGRES_USER,
    POSTGRES_PASSWORD,
    POSTGRES_SSL,
} from './postgresEnv.js';

export const botEnvironmentSchema = z.object({
    TELEGRAM_BOT_TOKEN: z.string().min(1),
    TELEGRAM_SECURITY_TOKEN: z.string().min(1),
    OPENAI_API_KEY: z.string().min(1),
    OPENAI_PROJECT_ID: z.string().min(1),
    MAIN_MESSAGE_QUEUE_URL: z.string().min(1),
});

export type BotEnvironment = z.infer<typeof botEnvironmentSchema>;

export const {
    TELEGRAM_BOT_TOKEN, TELEGRAM_SECURITY_TOKEN, OPENAI_API_KEY, OPENAI_PROJECT_ID, MAIN_MESSAGE_QUEUE_URL,
} = parseEnvironment(botEnvironmentSchema);
