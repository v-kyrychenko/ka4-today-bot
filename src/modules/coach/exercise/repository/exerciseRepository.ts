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

    const rows = result.rows as unknown as RankedDictExerciseRow[];
    const items = rows.map(exerciseMapper.toRankedRow);

    return {
        items,
        total: result.rowCount,
    };
}
