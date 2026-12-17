import {telegramClient} from '#app/infrastructure/integrations/telegram/telegramClient.js';
import type {DailyWorkoutPlan} from '#app/modules/telegram/repository/dailyWorkoutRepository.js';
import {I18N_KEYS} from '#app/shared/i18n/i18nKeys.js';
import {i18nService} from '#app/shared/i18n/i18nService.js';
import {log, logError} from '#app/shared/logging/index.js';
import {exerciseImageSigning} from './exerciseImageSigning.js';

type Exercise = DailyWorkoutPlan['exercises'][number];
const labels = I18N_KEYS.telegram.dailyWorkout;
const YOUTUBE_HOSTS = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be']);
const PHOTO_CAPTION_LIMIT = 1024;
const TEXT_CHUNK_LIMIT = 3500;
const VIDEO_URL_LIMIT = 500;

export const dailyWorkoutDelivery = {sendPlan, sendText};

async function sendPlan(chatId: number, lang: string, plan: DailyWorkoutPlan): Promise<void> {
    await sendText(chatId, formatHeader(plan, lang));

    for (const [index, exercise] of plan.exercises.entries()) {
        const text = formatExercise(exercise, lang, `${index + 1}/${plan.exercises.length}`);
        await sendExercise(chatId, exercise, text, lang);
    }

    log('[telegram.dailyWorkout] Plan delivered', {exerciseCount: plan.exercises.length});
}

function formatHeader(plan: DailyWorkoutPlan, lang: string): string {
    const time = Temporal.PlainDateTime.from(plan.scheduledAt)
        .toPlainTime()
        .toString({smallestUnit: 'minute'});
    const details = i18nService.tr(lang, labels.details, {time, count: plan.exercises.length});
    const notes = notesBlock(plan.coachNotes, i18nService.tr(lang, labels.workoutNotes));

    return [i18nService.tr(lang, labels.title), details, notes].filter(Boolean)
        .join('\n\n');
}

function formatExercise(exercise: Exercise, lang: string, position: string): string {
    const targets = i18nService.tr(lang, labels.targets, {sets: exercise.sets, reps: exercise.reps});
    const weight = exercise.weight === null ? '' : i18nService.tr(lang, labels.weight, {weight: exercise.weight});
    const notes = notesBlock(exercise.coachNotes, i18nService.tr(lang, labels.exerciseNotes));
    const instructions = formatInstructions(exercise.instructions, lang);

    const prescription = [targets, weight].filter(Boolean)
        .join(' · ');
    const heading = `${position} · ${exercise.name}\n${prescription}`;

    return [heading, instructions, notes].filter(Boolean)
        .join('\n\n');
}

function formatInstructions(steps: readonly string[], lang: string): string {
    const numbered = steps.map((step) => step.trim())
        .filter(Boolean)
        .map((step, index) => `${index + 1}. ${step}`);

    return numbered.length ? [i18nService.tr(lang, labels.instructions), ...numbered].join('\n') : '';
}

function notesBlock(notes: string | null, label: string): string {
    return notes?.trim() ? `${label}\n${notes.trim()}` : '';
}

async function sendExercise(chatId: number, exercise: Exercise, text: string, lang: string): Promise<void> {
    const video = getYouTubeUrl(exercise.videoUrl);
    const thumbnail = video && getYouTubeThumbnail(video);
    const image = exercise.images.find((value) => value.trim());
    const caption = text.length <= PHOTO_CAPTION_LIMIT ? text : '';
    const button = video ? {
        inline_keyboard: [[{
            text: i18nService.tr(lang, labels.watchVideo),
            url: video,
        }]],
    } : undefined;

    if (!caption) {
        await sendText(chatId, text);
    }

    const sent = (thumbnail && await trySendPhoto(chatId, thumbnail, caption, button))
        || (image && await trySendPhoto(chatId, image, caption, button));
    if (!sent && (caption || video)) {
        await sendText(chatId, caption, video);
    }
}

function getYouTubeThumbnail(video: string): string | undefined {
    const url = new URL(video);
    const [, path, id] = url.pathname.split('/');
    const videoId = url.hostname === 'youtu.be' ? path
        : ['shorts', 'embed', 'live'].includes(path) ? id : url.searchParams.get('v');

    if (videoId && /^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
        return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
    }
}

function getYouTubeUrl(value: string | null): string | undefined {
    if (!value || value.length > VIDEO_URL_LIMIT || !URL.canParse(value)) {
        return undefined;
    }

    const url = new URL(value);
    return url.protocol === 'https:' && YOUTUBE_HOSTS.has(url.hostname) && !url.username && !url.password
        ? url.href
        : undefined;
}

async function trySendPhoto(chatId: number, image: string, caption: string, button?: unknown): Promise<boolean> {
    try {
        const url = URL.canParse(image) ? new URL(image) : null;
        const photo = url ? (url.protocol === 'https:' ? url.href : null)
            : await exerciseImageSigning.signExerciseImageUrl(image);

        if (!photo) {
            return false;
        }

        await telegramClient.sendPhoto(chatId, photo, caption, true, button);
        return true;
    } catch {
        logError('[telegram.dailyWorkout] Photo delivery failed; keeping exercise text');
        return false;
    }
}

async function sendText(chatId: number, text: string, previewUrl?: string): Promise<void> {
    const parts = splitText(text);

    for (const [index, part] of parts.entries()) {
        const link = index === parts.length - 1 ? previewUrl : undefined;
        await telegramClient.sendMessage(chatId, link ? `${part}\n\n▶️ ${link}` : part, undefined, {
            previewUrl: link,
            hidePayload: true,
        });
    }
}

function splitText(text: string): string[] {
    const parts: string[] = [];
    while (text.length > TEXT_CHUNK_LIMIT) {
        let end = text.lastIndexOf('\n', TEXT_CHUNK_LIMIT);
        if (end <= 0) {
            end = TEXT_CHUNK_LIMIT;
            if (/[\uD800-\uDBFF]/.test(text.charAt(end - 1))) {
                end--;
            }
        }
        parts.push(text.slice(0, end));
        text = text.slice(end)
            .trimStart();
    }
    return [...parts, text];
}
