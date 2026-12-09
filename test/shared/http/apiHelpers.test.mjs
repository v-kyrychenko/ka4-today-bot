import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {loadSourceModule} from '../../helpers/loadSourceModule.mjs';

const api = await loadSourceModule('src/shared/http/apiHelpers.ts');
const {exerciseSearchQuerySchema} = await loadSourceModule('src/modules/coach/exercise/domain/exercise.ts');

test('pagination preserves defaults, page zero, empty-string defaults, and unrelated query parameters', () => {
    assert.deepEqual(api.parsePagination({}), {page: 0, size: 20});
    assert.deepEqual(api.parsePagination({queryStringParameters: {page: '', size: ''}}), {page: 0, size: 20});
    assert.deepEqual(api.parsePagination({queryStringParameters: {page: '2', size: '100', q: 'ignored'}}), {
        page: 2,
        size: 100,
    });

    for (const query of [{page: '-1'}, {page: '0.5'}, {size: '0'}, {size: '101'}, {page: 'abc'}]) {
        assert.throws(() => api.parsePagination({queryStringParameters: query}), {statusCode: 400});
    }
});

test('path ID validation preserves missing/invalid errors and converts valid strings', () => {
    assert.equal(api.parseRequiredPositiveIntegerPathParam({pathParameters: {id: '42'}}, 'id'), 42);
    assert.throws(() => api.parseRequiredPositiveIntegerPathParam({}, 'id'), {
        statusCode: 400,
        message: "Path param 'id' is required",
    });

    for (const id of ['0', '-1', '1.5', 'text', 'Infinity']) {
        assert.throws(() => api.parseRequiredPositiveIntegerPathParam({pathParameters: {id}}, 'id'), {
            statusCode: 400,
            message: "Path param 'id' must be a positive integer",
        });
    }
});

test('exercise search uses shared zero-based page/size pagination', () => {
    assert.deepEqual(exerciseSearchQuerySchema.parse({q: ' bench '}), {q: 'bench', page: 0, size: 20});
    assert.deepEqual(exerciseSearchQuerySchema.parse({q: 'bench', page: '2', size: '3'}), {
        q: 'bench',
        page: 2,
        size: 3,
    });
    assert.deepEqual(exerciseSearchQuerySchema.parse({q: 'bench', page: '0', size: '100'}), {
        q: 'bench', page: 0, size: 100,
    });

    for (const query of [{}, {q: ' '}, {q: 'bench', page: '-1'}, {q: 'bench', size: '101'},
        {q: 'bench', size: '0'}, {q: 'bench', page: '0.5'}]) {
        assert.equal(exerciseSearchQuerySchema.safeParse(query).success, false);
    }
});
