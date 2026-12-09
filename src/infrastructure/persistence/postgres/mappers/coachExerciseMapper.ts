import {DEFAULT_LANG} from '#app/app/config/constants.js';
import {i18nService} from '#app/shared/i18n/i18nService.js';
import type {CoachExerciseItem} from '#app/modules/coach/exercise/domain/exercise.js';
import {rankedCoachExerciseRowSchema} from '#app/infrastructure/persistence/postgres/models/coachExerciseRow.js';
import type {
    CoachExerciseRow,
    RankedCoachExerciseRow,
} from '#app/infrastructure/persistence/postgres/models/coachExerciseRow.js';
import {exerciseMapper} from './exerciseMapper.js';

export const coachExerciseMapper = {
    toAppModel,
    toRankedRow,
};

function toAppModel(row: CoachExerciseRow, lang?: string | null): CoachExerciseItem {
    return {
        id: row.id,
        systemExerciseId: row.system_exercise_id,
        name: exerciseMapper.toLocalizedName(row.name, lang),
        level: row.level,
        category: row.category,
        force: row.force,
        mechanic: row.mechanic,
        equipment: row.equipment,
        primaryMuscles: row.primary_muscles,
        secondaryMuscles: row.secondary_muscles ?? [],
        instructions: i18nService.normalizeLang(lang) === DEFAULT_LANG
            ? row.instructions.uk ?? row.instructions.en
            : row.instructions.en,
        images: row.images ?? [],
        videoUrl: row.video_url,
    };
}

function toRankedRow(row: unknown): RankedCoachExerciseRow {
    return rankedCoachExerciseRowSchema.parse(row);
}
