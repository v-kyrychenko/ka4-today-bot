import {telegramClient} from '#app/infrastructure/integrations/telegram/telegramClient.js';
import {MAX_TELEGRAM_PHOTO_BYTES} from '#app/infrastructure/integrations/telegram/telegramConfig.js';
import type {TelegramPhoto} from '#app/modules/telegram/model/telegram.js';
import {promptReplyService} from '#app/modules/telegram/features/prompts/promptReplyService.js';
import {foodAnalysisSchema, foodEstimateSchema} from './foodLoggingModel.js';
import type {FoodEstimate} from './foodLoggingModel.js';

export class FoodAnalysisError extends Error {
    constructor(readonly stage: 'download' | 'provider' | 'response') {
        super(`Food photo analysis failed: ${stage}`);
    }
}

export async function analyzeFood(
    photos: readonly TelegramPhoto[],
    lang: string,
    comment: string | null = null,
): Promise<FoodEstimate | null> {
    const photo = selectPhoto(photos);

    if (!photo) {
        return null;
    }

    const imageDataUrl = await downloadPhoto(photo.file_id);
    const reply = await requestEstimate(imageDataUrl, lang, comment);

    return parseEstimate(reply);
}

function selectPhoto(photos: readonly TelegramPhoto[]): TelegramPhoto | undefined {
    return [...photos]
        .filter((entry) => (entry.file_size ?? 0) <= MAX_TELEGRAM_PHOTO_BYTES)
        .sort((left, right) => right.width * right.height - left.width * left.height)[0];
}

async function downloadPhoto(fileId: string): Promise<string> {
    try {
        const bytes = await telegramClient.downloadPhoto(fileId);

        return `data:image/jpeg;base64,${bytes.toString('base64')}`;
    } catch {
        throw new FoodAnalysisError('download');
    }
}

async function requestEstimate(imageDataUrl: string, lang: string, comment: string | null): Promise<string> {
    try {
        return await promptReplyService.fetchOpenAiReply({
            promptRef: 'food_photo_parser',
            lang,
            imageDataUrl,
            variables: {FOOD_COMMENT: JSON.stringify(comment)},
        });
    } catch {
        throw new FoodAnalysisError('provider');
    }
}

function parseEstimate(reply: string): FoodEstimate | null {
    try {
        const analysis = foodAnalysisSchema.parse(JSON.parse(reply));

        return analysis.recognized ? foodEstimateSchema.parse(analysis) : null;
    } catch {
        throw new FoodAnalysisError('response');
    }
}
