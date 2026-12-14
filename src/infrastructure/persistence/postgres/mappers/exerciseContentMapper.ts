import {DEFAULT_LANG} from '#app/app/config/constants.js';
import {localizedExerciseInstructionsSchema} from '#app/shared/domain/exerciseContent.js';
import type {ExerciseContent, LocalizedExerciseName} from '#app/shared/domain/exerciseContent.js';
import {i18nService} from '#app/shared/i18n/i18nService.js';
import type {CoachExerciseRow} from '#app/infrastructure/persistence/postgres/models/coachExerciseRow.js';

type ExerciseContentRow = Pick<CoachExerciseRow, 'name' | 'instructions' | 'images' | 'video_url'>;

export const exerciseContentMapper = {toContent, toLocalizedName};

function toContent(row: ExerciseContentRow, lang?: string | null): ExerciseContent {
    const {data} = localizedExerciseInstructionsSchema.safeParse(row.instructions);
    const english = data?.en ?? [];

    return {
        name: toLocalizedName(row.name, lang),
        instructions: i18nService.normalizeLang(lang) === DEFAULT_LANG ? data?.uk ?? english : english,
        images: row.images ?? [],
        videoUrl: row.video_url,
    };
}

function toLocalizedName(name: LocalizedExerciseName, lang?: string | null): string {
    return i18nService.normalizeLang(lang) === DEFAULT_LANG ? name.uk ?? name.en : name.en;
}
