export const TELEGRAM_API_LABEL = 'TELEGRAM';
export const TELEGRAM_BASE_URL = 'https://api.telegram.org';
export const TELEGRAM_HEADERS = {
    'Content-Type': 'application/json',
};
export const REDACTED_TELEGRAM_TOKEN = '****';

export const MAX_TELEGRAM_PHOTO_BYTES = 5 * 1024 * 1024;
export const TELEGRAM_PHOTO_DOWNLOAD_TIMEOUT_MS = 15_000;
export const TELEGRAM_PHOTO_PATH_PATTERN = /^photos\/[a-zA-Z0-9_.-]+$/;
export const TELEGRAM_PHOTO_JPEG_SIGNATURE: readonly number[] = [0xff, 0xd8, 0xff];
