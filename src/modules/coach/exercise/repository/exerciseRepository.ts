import {sql} from 'drizzle-orm';
import {exerciseMapper} from '#app/infrastructure/persistence/postgres/mappers/exerciseMapper.js';
import type {RankedDictExerciseRow} from '#app/infrastructure/persistence/postgres/models/exerciseRow.js';
import {getPostgresDb} from '#app/infrastructure/persistence/postgres/postgresDb.js';
import type {ExerciseSearchRequest} from '#app/modules/coach/exercise/domain/exercise.js';

export const exerciseRepository = {
    search,
};

export async function search(input: ExerciseSearchRequest) {
    const databasePage = input.page - 1;
    const query = sql<RankedDictExerciseRow>`select * from search_dict_exercises(${input.q}, ${databasePage}, ${input.limit})`;

    const result = await getPostgresDb()
        .execute(query);

    const items = result.rows.map(exerciseMapper.toRankedRow);

    return {
        items,
        total: items[0]?.total_count ?? await countMatches(input),
    };
}

async function countMatches(input: ExerciseSearchRequest): Promise<number> {
    if (input.page === 1) {
        return 0;
    }

    const query = sql<RankedDictExerciseRow>`select * from search_dict_exercises(${input.q}, 0, 1)`;
    const result = await getPostgresDb()
        .execute(query);

    return result.rows.length ? exerciseMapper.toRankedRow(result.rows[0]).total_count : 0;
}
