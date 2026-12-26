import {DEFAULT_LANG} from '#app/app/config/constants.js';
import type {ExerciseContent} from '#app/shared/domain/exerciseContent.js';
import {i18nService} from '#app/shared/i18n/i18nService.js';
import {coachExerciseRowSchema} from '#app/infrastructure/persistence/postgres/models/coachExerciseRow.js';
import type {CoachExerciseRow} from '#app/infrastructure/persistence/postgres/models/coachExerciseRow.js';

export type ExerciseContentRow = Pick<CoachExerciseRow, 'name' | 'instructions' | 'images' | 'video_url'>;

export const exerciseContentMapper = {toContent, toLocalizedName};

function toContent(row: ExerciseContentRow, lang?: string | null): ExerciseContent {
    const instructions = coachExerciseRowSchema.shape.instructions.safeParse(row.instructions).data;
    const images = coachExerciseRowSchema.shape.images.safeParse(row.images).data;
    const english = instructions?.en ?? [];

    return {
        name: toLocalizedName(row.name, lang),
        instructions: i18nService.normalizeLang(lang) === DEFAULT_LANG ? instructions?.uk ?? english : english,
        images: images ?? [],
        videoUrl: row.video_url,
    };
}

function toLocalizedName(input: unknown, lang?: string | null): string {
    const name = coachExerciseRowSchema.shape.name.parse(input);

    return i18nService.normalizeLang(lang) === DEFAULT_LANG ? name.uk ?? name.en : name.en;
}
