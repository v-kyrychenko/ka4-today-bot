import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {drizzle} from 'drizzle-orm/node-postgres';
import {loadSourceModule} from '../../../helpers/loadSourceModule.mjs';

function workoutRow(id, scheduledAt) {
    return [
        String(id), null, '42', '7', scheduledAt, 'PLANNED', null, ['chest'],
        '7', '42', 'Test', 'Client', 'ACTIVE', null, '2000-01-01',
        '2026-12-04 08:15:30', null, 'strength', null, 'male', '+380501234567', 'beginner',
        'a1457c5b-f7d7-4fe6-8826-9795ecc2851a',
    ];
}

test('workout listing validates filters, maps joined rows, and scopes SQL to the authenticated coach', async (t) => {
    const previousLocal = process.env.AWS_SAM_LOCAL;
    delete process.env.AWS_SAM_LOCAL;
    const queries = [];
    let empty = false;
    let scheduledAt = '2026-11-28 08:30:00';
    let workouts;
    globalThis.__workoutListDb = drizzle({
        async query(config, params) {
            queries.push({sql: config.text, params});
            if (config.text.includes('from "coach"')) {
                return {rows: params[0] === 'linked' ? [[42, 'linked', 'Test', 'Coach', null, null]] : []};
            }
            if (config.text.includes('count(*)')) {
                return {rows: [[String(workouts?.length ?? 8)]]};
            }

            if (workouts) {
                const hasOffset = config.text.includes(' offset ');
                const offset = hasOffset ? params.at(-1) : 0;
                const size = params.at(hasOffset ? -2 : -1);
                const direction = config.text.includes('"scheduled_at" desc') ? -1 : 1;
                const sorted = workouts.toSorted((first, second) => direction * (
                    first.scheduledAt.localeCompare(second.scheduledAt) || first.id - second.id
                ));
                const rows = sorted.slice(offset, offset + size)
                    .map((workout) => workoutRow(workout.id, workout.scheduledAt));

                return {rows};
            }

            return {rows: empty ? [] : [workoutRow(9, scheduledAt)]};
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
            assert.match(queries[2].sql, /order by "workout_session"\."scheduled_at" asc, "workout_session"\."id" asc/);
        });

        await t.test('sorts tied timestamps by ID before paginating in either direction', async () => {
            workouts = [
                {id: 11, scheduledAt: '2026-11-28 08:30:00'},
                {id: 12, scheduledAt: '2026-11-28 09:00:00'},
                {id: 9, scheduledAt: '2026-11-28 08:30:00'},
                {id: 10, scheduledAt: '2026-11-28 08:30:00'},
            ];

            try {
                for (const [order, expectedPages] of [['asc', [[9, 10], [11, 12]]], ['desc', [[12, 11], [10, 9]]]]) {
                    const sort = `order by "workout_session"."scheduled_at" ${order}, "workout_session"."id" ${order}`;

                    for (const [page, expectedIds] of expectedPages.entries()) {
                        queries.length = 0;
                        const response = await handler(event({from: '2026-11-28', order, page: String(page), size: '2'}));
                        assert.equal(response.statusCode, 200);
                        assert.equal(response.headers['X-Total-Count'], '4');
                        assert.deepEqual(JSON.parse(response.body).map((workout) => workout.id), expectedIds);
                        assert.doesNotMatch(queries[1].sql, /order by|limit|offset/);
                        assert.ok(queries[2].sql.endsWith(`${sort} limit $4${page === 0 ? '' : ' offset $5'}`));
                        assert.deepEqual(queries[2].params.slice(3), page === 0 ? [2] : [2, 2]);
                    }
                }
            } finally {
                workouts = undefined;
            }
        });

        await t.test('equal dates select the entire calendar day', async () => {
            queries.length = 0;
            const response = await handler(event({from: '2026-03-29', to: '2026-03-29'}));
            assert.equal(response.statusCode, 200);
            assert.deepEqual(queries[1].params, [42, 42, '2026-03-29', '2026-03-30']);
        });

        await t.test('from alone applies only the inclusive start bound', async () => {
            queries.length = 0;
            const response = await handler(event({from: '2026-03-29'}));
            assert.equal(response.statusCode, 200);
            const filterParams = [42, 42, '2026-03-29'];
            assert.deepEqual(queries[1].params, filterParams);
            assert.deepEqual(queries[2].params, [...filterParams, 20]);
            for (const query of queries.slice(1)) {
                assert.match(query.sql, /"workout_session"\."scheduled_at" >= \$3/);
                assert.doesNotMatch(query.sql, /"workout_session"\."scheduled_at" </);
            }
        });

        await t.test('to with a status applies only the inclusive next-midnight bound', async () => {
            queries.length = 0;
            const response = await handler(event({to: '2026-12-30', status: 'PLANNED'}));
            assert.equal(response.statusCode, 200);
            const filterParams = [42, 42, '2026-12-31', 'PLANNED'];
            assert.deepEqual(queries[1].params, filterParams);
            assert.deepEqual(queries[2].params, [...filterParams, 20]);
            for (const query of queries.slice(1)) {
                assert.match(query.sql, /"workout_session"\."scheduled_at" <= \$3/);
                assert.doesNotMatch(query.sql, /"workout_session"\."scheduled_at" >=/);
                assert.match(query.sql, /"workout_session"\."status" in \(\$4\)/);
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
                {order: ''}, {order: 'DESC'}, {order: 'newest'}, {order: 'asc,desc'},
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
