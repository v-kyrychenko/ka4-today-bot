import {sql} from 'drizzle-orm';
import {exerciseMapper} from '#app/infrastructure/persistence/postgres/mappers/exerciseMapper.js';
import {coachExerciseMapper} from '#app/infrastructure/persistence/postgres/mappers/coachExerciseMapper.js';
import type {RankedDictExerciseRow} from '#app/infrastructure/persistence/postgres/models/exerciseRow.js';
import {getPostgresDb} from '#app/infrastructure/persistence/postgres/postgresDb.js';
import type {
    CoachExerciseSearchRequest,
    DictionaryExerciseSearchRequest,
} from '#app/modules/coach/exercise/domain/exercise.js';

export const exerciseRepository = {
    search,
    searchForCoach,
};

async function searchForCoach(input: CoachExerciseSearchRequest) {
    const items = await findCoachMatches(input);
    const firstPage = items.length || input.page === 0 ? items : await findCoachMatches({...input, page: 0, size: 1});

    return {
        items,
        total: firstPage[0]?.total_count ?? 0,
    };
}

async function findCoachMatches(input: CoachExerciseSearchRequest) {
    const query = sql`select * from search_coach_exercises(${input.coachId}, ${input.q}, ${input.page}, ${input.size})`;
    const result = await getPostgresDb()
        .execute(query);

    return result.rows.map(coachExerciseMapper.toRankedRow);
}

/** @deprecated used by legacy telegram functionality, for removal. */
export async function search(input: DictionaryExerciseSearchRequest) {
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

async function countMatches(input: DictionaryExerciseSearchRequest): Promise<number> {
    if (input.page === 1) {
        return 0;
    }

    const query = sql<RankedDictExerciseRow>`select * from search_dict_exercises(${input.q}, 0, 1)`;
    const result = await getPostgresDb()
        .execute(query);

    return result.rows.length ? exerciseMapper.toRankedRow(result.rows[0]).total_count : 0;
}
