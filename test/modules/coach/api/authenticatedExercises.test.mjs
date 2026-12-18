import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {drizzle} from 'drizzle-orm/node-postgres';
import {loadSourceModule} from '../../../helpers/loadSourceModule.mjs';

test('exercise search requires a linked coach and maps bilingual catalog results', async (t) => {
    const previousLocal = process.env.AWS_SAM_LOCAL;
    const previousSubject = process.env.LOCAL_AUTH_SUB;
    delete process.env.AWS_SAM_LOCAL;
    process.env.LOCAL_AUTH_SUB = 'linked';
    const queries = [];
    globalThis.__authenticatedExerciseDb = drizzle({
        async query(config, params) {
            queries.push({sql: config.text, params});

            if (config.text.includes('from "coach"')) {
                return {rows: params[0] === 'linked' ? [[42, 'linked', 'Test', 'Coach', null, null]] : []};
            }

            assert.match(config.text, /from search_coach_exercises\(/);
            assert.equal(params[0], 42);

            if (params[1] === 'no matches' || params[2] > 2) {
                return {rows: []};
            }

            return {rows: [{
                id: '44',
                system_exercise_id: '9',
                coach_id: '42',
                video_url: 'https://example.com/bench',
                name: {en: 'Bench Press', uk: 'Жим лежачи'},
                level: 'beginner',
                category: 'strength',
                force: 'push',
                mechanic: 'compound',
                equipment: 'barbell',
                primary_muscles: ['chest'],
                secondary_muscles: [],
                instructions: {en: 'Push\nLower', uk: 'Виконайте жим\nОпустіть штангу'},
                images: [],
                score: '411',
                total_count: '8',
            }]};
        },
    });
    const plugin = {
        name: 'authenticated-exercise-database',
        setup(context) {
            context.onResolve({filter: /postgresDb\.js$/}, () => ({path: 'db', namespace: 'exercise-api-test'}));
            context.onResolve({filter: /appInitializer\.js$/}, () => ({path: 'init', namespace: 'exercise-api-test'}));
            context.onLoad({filter: /.*/, namespace: 'exercise-api-test'}, ({path}) => ({
                contents: path === 'db'
                    ? 'export const getPostgresDb = () => globalThis.__authenticatedExerciseDb;'
                    : 'export const initializeApp = async () => {};',
                loader: 'js',
            }));
        },
    };

    try {
        const {handler} = await loadSourceModule('src/modules/coach/exercise/api/index.ts', [plugin]);
        const event = (query = {q: 'жим'}, claims = {sub: 'linked', token_use: 'access'}) => ({
            requestContext: {routeKey: 'GET /v1/exercises', authorizer: {jwt: {claims}}},
            queryStringParameters: query,
        });

        await t.test('missing claims and ID tokens cannot reach the database, even with a local fixture set', async () => {
            queries.length = 0;
            assert.equal((await handler(event({}, {}))).statusCode, 401);
            assert.equal((await handler(event({}, {sub: 'linked', token_use: 'id'}))).statusCode, 401);
            assert.equal(queries.length, 0);
        });

        await t.test('an unlinked subject cannot search or impersonate a coach through query parameters', async () => {
            queries.length = 0;
            const response = await handler(event({q: 'жим', coachId: '42'}, {sub: 'unlinked', token_use: 'access'}));

            assert.equal(response.statusCode, 403);
            assert.equal(queries.length, 1);
            assert.deepEqual(queries[0].params, ['unlinked', 1]);
        });

        await t.test('a linked coach gets Ukrainian results by default and the full result count', async () => {
            queries.length = 0;
            const response = await handler(event({q: 'жим', page: '1', size: '3'}));
            const body = JSON.parse(response.body);

            assert.equal(response.statusCode, 200);
            assert.equal(Array.isArray(body), true);
            assert.equal(body[0].name, 'Жим лежачи');
            assert.equal(body[0].id, 44);
            assert.equal(body[0].systemExerciseId, 9);
            assert.equal(body[0].videoUrl, 'https://example.com/bench');
            assert.equal('key' in body[0], false);
            assert.deepEqual(body[0].instructions, ['Виконайте жим', 'Опустіть штангу']);
            assert.equal(response.headers['X-Total-Count'], '8');
            assert.deepEqual(queries[0].params, ['linked', 1]);
            assert.deepEqual(queries[1].params, [42, 'жим', 1, 3]);
        });

        await t.test('request parameters cannot override the authenticated coach', async () => {
            queries.length = 0;
            const response = await handler(event({q: 'жим', coachId: '99', coach_id: '99'}));

            assert.equal(response.statusCode, 200);
            assert.deepEqual(queries[1].params, [42, 'жим', 0, 20]);
        });

        await t.test('explicit English output is independent of the Ukrainian search query', async () => {
            const response = await handler(event({q: 'жим', lang: 'en'}));
            const body = JSON.parse(response.body);

            assert.equal(response.statusCode, 200);
            assert.equal(body[0].name, 'Bench Press');
            assert.deepEqual(body[0].instructions, ['Push', 'Lower']);
        });

        await t.test('an empty later page returns an array and the full coach-scoped count in the header', async () => {
            queries.length = 0;
            const response = await handler(event({q: 'жим', page: '3', size: '3'}));

            assert.equal(response.statusCode, 200);
            assert.deepEqual(JSON.parse(response.body), []);
            assert.equal(response.headers['X-Total-Count'], '8');
            assert.deepEqual(queries[1].params, [42, 'жим', 3, 3]);
            assert.deepEqual(queries[2].params, [42, 'жим', 0, 1]);
        });

        await t.test('no matches return an empty array and a zero count', async () => {
            queries.length = 0;
            const response = await handler(event({q: 'no matches'}));

            assert.equal(response.statusCode, 200);
            assert.deepEqual(JSON.parse(response.body), []);
            assert.equal(response.headers['X-Total-Count'], '0');
            assert.equal(queries.length, 2);
        });

        await t.test('query validation runs after authentication and before catalog search', async () => {
            queries.length = 0;
            assert.equal((await handler(event({q: ' '}))).statusCode, 400);
            assert.equal(queries.length, 1);
        });

        await t.test('the legacy ua language code is rejected before searching', async () => {
            queries.length = 0;
            assert.equal((await handler(event({q: 'жим', lang: 'ua'}))).statusCode, 400);
            assert.equal(queries.length, 1);
        });

        await t.test('invalid shared pagination is rejected before searching', async () => {
            for (const pagination of [{page: '-1'}, {page: '0.5'}, {size: '0'}, {size: '101'}]) {
                queries.length = 0;
                assert.equal((await handler(event({q: 'жим', ...pagination}))).statusCode, 400);
                assert.equal(queries.length, 1);
            }
        });

        await t.test('SAM local resolves LOCAL_AUTH_SUB through the same linked-coach check', async () => {
            process.env.AWS_SAM_LOCAL = 'true';

            assert.equal((await handler(event({q: 'жим'}, {}))).statusCode, 200);
            process.env.LOCAL_AUTH_SUB = 'unlinked';
            assert.equal((await handler(event({q: 'жим'}, {}))).statusCode, 403);
            delete process.env.LOCAL_AUTH_SUB;
            assert.equal((await handler(event({q: 'жим'}, {}))).statusCode, 401);
        });
    } finally {
        if (previousLocal === undefined) delete process.env.AWS_SAM_LOCAL;
        else process.env.AWS_SAM_LOCAL = previousLocal;
        if (previousSubject === undefined) delete process.env.LOCAL_AUTH_SUB;
        else process.env.LOCAL_AUTH_SUB = previousSubject;
        delete globalThis.__authenticatedExerciseDb;
    }
});
