import {jsonResponse} from '../../../../shared/http/apiHelpers.js';
import {parseApiInput} from '../../../../shared/http/validation.js';
import type {ApiGatewayHttpEvent, LambdaResponse} from '../../../../shared/types/aws.js';
import {searchExercises} from '../application/searchExercises.js';
import {exerciseSearchQuerySchema} from '../domain/exercise.js';

export async function handleExerciseGet(event: ApiGatewayHttpEvent): Promise<LambdaResponse> {
    const query = parseApiInput(event.queryStringParameters ?? {}, exerciseSearchQuerySchema);
    const result = await searchExercises(query);

    return jsonResponse(200, {
        items: result.items,
        pagination: {page: query.page, limit: query.limit, total: result.total},
    });
}
