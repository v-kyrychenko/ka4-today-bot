import {jsonResponse} from '#app/shared/http/apiHelpers.js';
import {parseApiInput} from '#app/shared/http/validation.js';
import type {LambdaResponse} from '#app/shared/types/aws.js';
import {searchExercises} from '#app/modules/coach/exercise/application/searchExercises.js';
import {exerciseSearchQuerySchema} from '#app/modules/coach/exercise/domain/exercise.js';
import type {AuthenticatedCoachContext} from '#app/modules/coach/auth/application/withAuthenticatedCoach.js';

export async function handleExerciseGet(context: AuthenticatedCoachContext): Promise<LambdaResponse> {
    const query = parseApiInput(context.event.queryStringParameters ?? {}, exerciseSearchQuerySchema);
    const result = await searchExercises(query);

    return jsonResponse(200, {
        items: result.items,
        pagination: {page: query.page, limit: query.limit, total: result.total},
    });
}
