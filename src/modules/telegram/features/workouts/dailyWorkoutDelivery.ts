import {DEFAULT_LANG} from '#app/app/config/constants.js';
import {telegramClient} from '#app/infrastructure/integrations/telegram/telegramClient.js';
import {exerciseMapper} from '#app/infrastructure/persistence/postgres/mappers/exerciseMapper.js';
import {localizedExerciseInstructionsSchema} from '#app/modules/coach/exercise/domain/exercise.js';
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
        await sendExercise(chatId, exercise, text);
    }

    log('[telegram.dailyWorkout] Plan delivered', {exerciseCount: plan.exercises.length});
}

function formatHeader(plan: DailyWorkoutPlan, lang: string): string {
    const time = Temporal.PlainDateTime.from(plan.scheduledAt).toPlainTime().toString({smallestUnit: 'minute'});
    const details = i18nService.tr(lang, labels.details, {time, count: plan.exercises.length});
    const notes = notesBlock(plan.coachNotes, i18nService.tr(lang, labels.workoutNotes));

    return [i18nService.tr(lang, labels.title), details, notes].filter(Boolean).join('\n\n');
}

function formatExercise(exercise: Exercise, lang: string, position: string): string {
    const name = exerciseMapper.toLocalizedName(exercise.name, lang);
    const targets = i18nService.tr(lang, labels.targets, {sets: exercise.sets, reps: exercise.reps});
    const weight = exercise.weight === null ? '' : i18nService.tr(lang, labels.weight, {weight: exercise.weight});
    const notes = notesBlock(exercise.coachNotes, i18nService.tr(lang, labels.exerciseNotes));
    const instructions = formatInstructions(exercise, lang);

    return [`${position} · ${name}\n${[targets, weight].filter(Boolean).join(' · ')}`, instructions, notes]
        .filter(Boolean).join('\n\n');
}

function formatInstructions(exercise: Exercise, lang: string): string {
    const result = localizedExerciseInstructionsSchema.safeParse(exercise.instructions);
    const steps = result.success
        ? i18nService.normalizeLang(lang) === DEFAULT_LANG ? result.data.uk ?? result.data.en : result.data.en
        : [];
    const numbered = steps.map((step) => step.trim()).filter(Boolean).map((step, index) => `${index + 1}. ${step}`);

    return numbered.length ? [i18nService.tr(lang, labels.instructions), ...numbered].join('\n') : '';
}

function notesBlock(notes: string | null, label: string): string {
    return notes?.trim() ? `${label}\n${notes.trim()}` : '';
}

async function sendExercise(chatId: number, exercise: Exercise, text: string): Promise<void> {
    const video = getYouTubeUrl(exercise.videoUrl);

    if (video) {
        await sendText(chatId, text, video);

        return;
    }

    const image = exercise.images?.find((value) => value.trim());

    if (!image || text.length > PHOTO_CAPTION_LIMIT || !await trySendPhoto(chatId, image, text)) {
        await sendText(chatId, text);
    }
    if (image && text.length > PHOTO_CAPTION_LIMIT) {
        await trySendPhoto(chatId, image, '');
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

async function trySendPhoto(chatId: number, image: string, caption: string): Promise<boolean> {
    try {
        const url = URL.canParse(image) ? new URL(image) : null;
        const photo = url ? (url.protocol === 'https:' ? url.href : null)
            : await exerciseImageSigning.signExerciseImageUrl(image);

        if (!photo) {
            return false;
        }

        await telegramClient.sendPhoto(chatId, photo, caption, true);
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
        text = text.slice(end).trimStart();
    }
    return [...parts, text];
}
