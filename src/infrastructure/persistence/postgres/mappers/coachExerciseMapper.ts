import {DEFAULT_LANG} from '#app/app/config/constants.js';
import {i18nService} from '#app/shared/i18n/i18nService.js';
import {localizedExerciseInstructionsSchema} from '#app/modules/coach/exercise/domain/exercise.js';
import type {CoachExerciseItem} from '#app/modules/coach/exercise/domain/exercise.js';
import {rankedCoachExerciseRowSchema} from '#app/infrastructure/persistence/postgres/models/coachExerciseRow.js';
import type {
    CoachExerciseRow,
    RankedCoachExerciseRow,
} from '#app/infrastructure/persistence/postgres/models/coachExerciseRow.js';
import {exerciseMapper} from './exerciseMapper.js';

type CoachExerciseContentRow = Pick<CoachExerciseRow, 'name' | 'instructions' | 'images' | 'video_url'>;
type CoachExerciseContent = Pick<CoachExerciseItem, 'name' | 'instructions' | 'images' | 'videoUrl'>;

export const coachExerciseMapper = {
    toAppModel,
    toRankedRow,
    toContent,
};

function toAppModel(row: CoachExerciseRow, lang?: string | null): CoachExerciseItem {
    return {
        id: row.id,
        systemExerciseId: row.system_exercise_id,
        level: row.level,
        category: row.category,
        force: row.force,
        mechanic: row.mechanic,
        equipment: row.equipment,
        primaryMuscles: row.primary_muscles,
        secondaryMuscles: row.secondary_muscles ?? [],
        ...toContent(row, lang),
    };
}

function toContent(row: CoachExerciseContentRow, lang?: string | null): CoachExerciseContent {
    const result = localizedExerciseInstructionsSchema.safeParse(row.instructions);
    const english = result.data?.en ?? [];

    return {
        name: exerciseMapper.toLocalizedName(row.name, lang),
        instructions: i18nService.normalizeLang(lang) === DEFAULT_LANG ? result.data?.uk ?? english : english,
        images: row.images ?? [],
        videoUrl: row.video_url,
    };
}

function toRankedRow(row: unknown): RankedCoachExerciseRow {
    return rankedCoachExerciseRowSchema.parse(row);
}
