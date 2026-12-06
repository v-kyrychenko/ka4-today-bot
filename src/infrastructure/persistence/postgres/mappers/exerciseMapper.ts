import {ExerciseItem, type LocalizedExerciseName} from '#app/modules/coach/exercise/domain/exercise.js';
import {DEFAULT_LANG} from '#app/app/config/constants.js';
import {i18nService} from '#app/shared/i18n/i18nService.js';
import {rankedDictExerciseRowSchema} from '#app/infrastructure/persistence/postgres/models/exerciseRow.js';
import type {
    DictExerciseRow,
    RankedDictExerciseRow,
} from '#app/infrastructure/persistence/postgres/models/exerciseRow.js';

export const exerciseMapper = {
    toAppModel,
    toRankedRow,
    toStringArray,
    toLocalizedName,
};

export function toAppModel(row: DictExerciseRow, lang?: string | null): ExerciseItem {
    return new ExerciseItem({
        id: Number(row.id),
        name: toLocalizedName(row.name, lang),
        key: row.key,
        level: row.level,
        category: row.category,
        force: row.force,
        mechanic: row.mechanic,
        equipment: row.equipment,
        primaryMuscles: toStringArray(row.primary_muscles),
        secondaryMuscles: toStringArray(row.secondary_muscles),
        instructions: i18nService.normalizeLang(lang) === DEFAULT_LANG
            ? row.instructions.uk ?? row.instructions.en
            : row.instructions.en,
        images: toStringArray(row.images),
    });
}

export function toRankedRow(row: unknown): RankedDictExerciseRow {
    return rankedDictExerciseRowSchema.parse(row);
}

export function toLocalizedName(name: LocalizedExerciseName, lang?: string | null): string {
    return i18nService.normalizeLang(lang) === DEFAULT_LANG ? name.uk ?? name.en : name.en;
}

export function toStringArray(value: unknown): string[] {
    if (!Array.isArray(value)) {
        return [];
    }

    return value.filter((item): item is string => typeof item === 'string');
}
