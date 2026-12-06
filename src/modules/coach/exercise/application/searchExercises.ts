import {exerciseMapper} from '#app/infrastructure/persistence/postgres/mappers/exerciseMapper.js';
import type {ExerciseSearchRequest, ExerciseSearchResult} from '#app/modules/coach/exercise/domain/exercise.js';
import {exerciseRepository} from '#app/modules/coach/exercise/repository/exerciseRepository.js';

export async function searchExercises(input: ExerciseSearchRequest): Promise<ExerciseSearchResult> {
    const result = await exerciseRepository.search(input);

    return {
        items: result.items.map((row) => exerciseMapper.toAppModel(row, input.lang)),
        total: result.total,
    };
}
