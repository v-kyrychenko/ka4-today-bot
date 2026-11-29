import {getEnvVar} from './getEnvVar.js';

export {getEnvVar};
export {
    POSTGRES_HOST,
    POSTGRES_PORT,
    POSTGRES_DB,
    POSTGRES_USER,
    POSTGRES_PASSWORD,
    POSTGRES_SSL,
} from './postgresEnv.js';

export const TELEGRAM_BOT_TOKEN = getEnvVar('TELEGRAM_BOT_TOKEN');
export const TELEGRAM_SECURITY_TOKEN = getEnvVar('TELEGRAM_SECURITY_TOKEN');
export const OPENAI_API_KEY = getEnvVar('OPENAI_API_KEY');
export const OPENAI_PROJECT_ID = getEnvVar('OPENAI_PROJECT_ID');
export const MAIN_MESSAGE_QUEUE_URL = getEnvVar('MAIN_MESSAGE_QUEUE_URL');
