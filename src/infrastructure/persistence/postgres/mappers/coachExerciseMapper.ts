import type {CoachExerciseItem} from '#app/modules/coach/exercise/domain/exercise.js';
import {rankedCoachExerciseRowSchema} from '#app/infrastructure/persistence/postgres/models/coachExerciseRow.js';
import type {
    CoachExerciseRow,
    RankedCoachExerciseRow,
} from '#app/infrastructure/persistence/postgres/models/coachExerciseRow.js';
import {exerciseContentMapper} from './exerciseContentMapper.js';

export const coachExerciseMapper = {
    toAppModel,
    toRankedRow,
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
        ...exerciseContentMapper.toContent(row, lang),
    };
}

function toRankedRow(row: unknown): RankedCoachExerciseRow {
    return rankedCoachExerciseRowSchema.parse(row);
}
