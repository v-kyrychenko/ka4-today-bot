import {coachExerciseMapper} from '#app/infrastructure/persistence/postgres/mappers/coachExerciseMapper.js';
import type {CoachExerciseSearchRequest, ExerciseSearchResult} from '#app/modules/coach/exercise/domain/exercise.js';
import {exerciseRepository} from '#app/modules/coach/exercise/repository/exerciseRepository.js';

export async function searchExercises(input: CoachExerciseSearchRequest): Promise<ExerciseSearchResult> {
    const result = await exerciseRepository.searchForCoach(input);

    return {
        items: result.items.map((row) => coachExerciseMapper.toAppModel(row, input.lang)),
        total: result.total,
    };
}
