import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {drizzle} from 'drizzle-orm/node-postgres';
import {loadSourceModule} from '../../../helpers/loadSourceModule.mjs';

test('workout listing validates filters, maps joined rows, and scopes SQL to the authenticated coach', async (t) => {
    const previousLocal = process.env.AWS_SAM_LOCAL;
    delete process.env.AWS_SAM_LOCAL;
    const queries = [];
    let empty = false;
    let scheduledAt = '2026-11-28 08:30:00';
    globalThis.__workoutListDb = drizzle({
        async query(config, params) {
            queries.push({sql: config.text, params});
            if (config.text.includes('from "coach"')) {
                return {rows: params[0] === 'linked' ? [[42, 'linked', 'Test', 'Coach', null, null]] : []};
            }
            if (config.text.includes('count(*)')) {
                return {rows: [['8']]};
            }
            return {
                rows: empty ? [] : [[
                    '9', null, '42', '7', scheduledAt, 'PLANNED', null, ['chest'],
                    '7', '42', 'Test', 'Client', 'ACTIVE', null, '2000-01-01',
                    '2026-12-04 08:15:30', null, 'strength', null, 'male', '+380501234567', 'beginner',
                    'a1457c5b-f7d7-4fe6-8826-9795ecc2851a',
                ]],
            };
        },
    });
    const plugin = {
        name: 'workout-list-database',
        setup(context) {
            context.onResolve({filter: /postgresDb\.js$/}, () => ({path: 'db', namespace: 'list-test'}));
            context.onResolve({filter: /appInitializer\.js$/}, () => ({path: 'init', namespace: 'list-test'}));
            context.onLoad({filter: /.*/, namespace: 'list-test'}, ({path}) => ({
                contents: path === 'db'
                    ? 'export const getPostgresDb = () => globalThis.__workoutListDb;'
                    : 'export const initializeApp = async () => {};',
                loader: 'js',
            }));
        },
    };

    try {
        const {handler} = await loadSourceModule('src/modules/coach/workouts/api/index.ts', [plugin]);
        const event = (query = {}, claims = {sub: 'linked', token_use: 'access'}) => ({
            requestContext: {routeKey: 'GET /v1/workouts', authorizer: {jwt: {claims}}},
            queryStringParameters: query,
        });

        await t.test('combines filters, maps client summary, and returns total before pagination', async () => {
            queries.length = 0;
            const response = await handler(event({
                from: '2026-11-28', to: '2026-11-29', status: 'PENDING, NEW,NEW',
                clientId: '7', page: '2', size: '3', coachId: '999',
            }));
            assert.equal(response.statusCode, 200);
            assert.equal(response.headers['X-Total-Count'], '8');
            assert.deepEqual(JSON.parse(response.body), [{
                id: 9, workoutScheduleId: null, coachId: 42, clientId: 7,
                scheduledAt: '2026-11-28T08:30:00+02:00', status: 'PLANNED', coachNotes: null,
                tags: ['chest'],
                client: {
                    id: 7, coachId: 42, firstName: 'Test', lastName: 'Client', status: 'ACTIVE',
                },
            }]);
            const filterParams = [42, 42, '2026-11-28', '2026-11-30', 'PENDING', 'NEW', 7];
            assert.deepEqual(queries[1].params, filterParams);
            assert.deepEqual(queries[2].params, [...filterParams, 3, 6]);
            for (const query of queries.slice(1)) {
                assert.match(query.sql, /inner join "client" on "client"\."id" = "workout_session"\."client_id"/);
                assert.match(query.sql, /"workout_session"\."coach_id" = \$1/);
                assert.match(query.sql, /"client"\."coach_id" = \$2/);
                assert.match(query.sql, /"workout_session"\."scheduled_at" >= \$3/);
                assert.match(query.sql, /"workout_session"\."scheduled_at" < \$4/);
                assert.match(query.sql, /"workout_session"\."status" in \(\$5, \$6\)/);
                assert.match(query.sql, /"workout_session"\."client_id" = \$7/);
            }
            assert.match(queries[2].sql, /order by "workout_session"\."scheduled_at" asc, "workout_session"\."id" asc/);
        });

        await t.test('defaults to today in Kyiv and includes all statuses with shared pagination defaults', async () => {
            queries.length = 0;
            const today = Temporal.Now.plainDateISO('Europe/Kyiv');
            const response = await handler(event());
            assert.equal(response.statusCode, 200);
            const filterParams = [42, 42, today.toString(), today.add({days: 1}).toString()];
            assert.deepEqual(queries[1].params, filterParams);
            assert.deepEqual(queries[2].params, [...filterParams, 20]);
            for (const query of queries.slice(1)) {
                assert.doesNotMatch(query.sql, /"workout_session"\."status" in/);
            }
            assert.doesNotMatch(queries[2].sql, /offset/);
        });

        await t.test('equal dates and either single bound select the entire calendar day', async () => {
            for (const query of [
                {from: '2026-03-29', to: '2026-03-29'},
                {from: '2026-03-29'},
                {to: '2026-03-29'},
            ]) {
                queries.length = 0;
                assert.equal((await handler(event(query))).statusCode, 200);
                assert.deepEqual(queries[1].params, [42, 42, '2026-03-29', '2026-03-30']);
            }
        });

        await t.test('scheduled times use the offset for their date', async () => {
            scheduledAt = '2026-07-28 08:30:00';
            const response = await handler(event({from: '2026-07-28'}));
            assert.equal(JSON.parse(response.body)[0].scheduledAt, '2026-07-28T08:30:00+03:00');
        });

        await t.test('empty pages retain the filtered total', async () => {
            empty = true;
            const response = await handler(event({page: '99'}));
            assert.equal(response.statusCode, 200);
            assert.deepEqual(JSON.parse(response.body), []);
            assert.equal(response.headers['X-Total-Count'], '8');
        });

        await t.test('invalid filters return 400 before accessing sessions', async () => {
            for (const query of [
                {from: '2026-02-29'}, {to: '2026-13-01'}, {from: '2026-1-01'},
                {from: '2026-11-29', to: '2026-11-28'}, {status: ''}, {status: 'NEW,'},
                {status: 'unknown'}, {clientId: '0'}, {clientId: '-1'}, {clientId: '1.5'},
                {clientId: '9007199254740992'}, {page: '-1'}, {size: '101'},
            ]) {
                queries.length = 0;
                assert.equal((await handler(event(query))).statusCode, 400, JSON.stringify(query));
                assert.equal(queries.length, 1);
            }
        });

        await t.test('missing authentication and unlinked coaches cannot list sessions', async () => {
            for (const [claims, status] of [
                [{}, 401], [{sub: 'linked', token_use: 'id'}, 401],
                [{sub: 'unknown', token_use: 'access'}, 403],
            ]) {
                queries.length = 0;
                assert.equal((await handler(event({}, claims))).statusCode, status);
                assert.equal(queries.some((query) => query.sql.includes('from "workout_session"')), false);
            }
        });
    } finally {
        if (previousLocal === undefined) delete process.env.AWS_SAM_LOCAL;
        else process.env.AWS_SAM_LOCAL = previousLocal;
        delete globalThis.__workoutListDb;
    }
});
