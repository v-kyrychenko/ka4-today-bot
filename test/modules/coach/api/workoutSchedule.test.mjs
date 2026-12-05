import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {drizzle} from 'drizzle-orm/node-postgres';
import {loadSourceModule} from '../../../helpers/loadSourceModule.mjs';

test('coach schedule PUT validates, authorizes, and upserts one weekday', async (t) => {
    const previousLocal = process.env.AWS_SAM_LOCAL;
    delete process.env.AWS_SAM_LOCAL;
    const queries = [];
    const schedules = new Map([['7:TUE', [2, 7, 'TUE', '10:00:00', ['other']]]]);
    let tags = ['preset', 'custom'];
    let failWrite = false;
    const connection = {
        release() {},
        async query(config, params = []) {
            const sql = typeof config === 'string' ? config : config.text;
            queries.push({sql, params});
            if (sql.includes('from "coach"')) {
                return {rows: params[0] === 'linked' ? [[42, 'linked', 'Test', 'Coach', null, null]] : []};
            }
            if (sql.includes('from "client"')) {
                assert.match(sql, /"client"\."id" = \$1 and "client"\."coach_id" = \$2/);
                assert.match(sql, /for share/);
                return {rows: params[0] === 7 && params[1] === 42 ? [[7]] : []};
            }
            if (sql.startsWith('insert')) {
                if (failWrite) throw new Error('simulated write failure');
                assert.match(sql, /on conflict \("client_id","day_of_week"\) do update set/);
                assert.doesNotMatch(sql, /workout_id|dict_prompt_id/);
                const key = `${params[0]}:${params[1]}`;
                const id = schedules.get(key)?.[0] ?? 3;
                const row = [id, params[0], params[1], `${params[2]}:00`, [...tags]];
                schedules.set(key, row);
                return {rows: [row]};
            }
            return {rows: []};
        },
    };
    globalThis.__scheduleTestDb = drizzle({
        query: connection.query.bind(connection),
        async connect() { return connection; },
    });
    try {
        const {handler} = await loadSourceModule('src/modules/coach/workouts/api/index.ts', [{
            name: 'schedule-database',
            setup(context) {
                context.onResolve({filter: /postgresDb\.js$/}, () => ({path: 'db', namespace: 'schedule-test'}));
                context.onResolve({filter: /appInitializer\.js$/}, () => ({path: 'init', namespace: 'schedule-test'}));
                context.onLoad({filter: /.*/, namespace: 'schedule-test'}, (args) => ({
                    contents: args.path === 'db'
                        ? 'export const getPostgresDb = () => globalThis.__scheduleTestDb;'
                        : 'export const initializeApp = async () => {};',
                    loader: 'js',
                }));
            },
        }]);
        const input = {dayOfWeek: 'MON', startTime: '08:30', tags};
        const event = (body = input, clientId = '7', claims = {sub: 'linked', token_use: 'access'}) => ({
            requestContext: {
                routeKey: 'PUT /v1/clients/{clientId}/schedule',
                authorizer: {jwt: {claims}},
            },
            pathParameters: {clientId},
            body: JSON.stringify(body),
        });

        await t.test('creates and replaces a weekday with a stable ID, leaving other days intact', async () => {
            const first = await handler(event());
            assert.equal(first.statusCode, 200);
            assert.deepEqual(JSON.parse(first.body), {id: 3, clientId: 7, ...input});
            tags = ['Custom', 'preset'];
            const changed = {...input, startTime: '09:45', tags};
            const second = await handler(event(changed));
            assert.equal(second.statusCode, 200);
            assert.deepEqual(JSON.parse(second.body), {id: 3, clientId: 7, ...changed});
            assert.equal((await handler(event(changed))).body, second.body);
            assert.deepEqual(schedules.get('7:TUE'), [2, 7, 'TUE', '10:00:00', ['other']]);
            assert.equal(schedules.size, 2);
            assert.ok(queries.some((query) => query.sql === 'commit'));
        });

        await t.test('accepts every weekday, boundary times, and empty tags', async () => {
            tags = [];
            for (const dayOfWeek of ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN']) {
                for (const startTime of ['00:00', '23:59']) {
                    const response = await handler(event({dayOfWeek, startTime, tags}));
                    assert.equal(response.statusCode, 200);
                    assert.equal(JSON.parse(response.body).startTime, startTime);
                    assert.deepEqual(JSON.parse(response.body).tags, []);
                }
            }
        });

        await t.test('rejects invalid bodies and IDs before accessing client or schedule data', async () => {
            const invalid = [
                {}, {...input, dayOfWeek: 'mon'}, {...input, dayOfWeek: 'BAD'},
                ...['24:00', '08:60', '8:30', '08:30:00'].map((startTime) => ({...input, startTime})),
                {...input, tags: ['']}, {...input, tags: ['  ']}, {...input, tags: [1]},
                {...input, tags: null}, {...input, tags: 'custom'}, {...input, coachId: 99}, null, [],
            ];
            for (const body of invalid) {
                queries.length = 0;
                assert.equal((await handler(event(body))).statusCode, 400);
                assert.equal(queries.some((query) => /from "client"|^insert|^begin/.test(query.sql)), false);
            }
            for (const clientId of ['0', '-1', 'abc', '1.5', undefined]) {
                assert.equal((await handler(event(input, clientId === undefined ? '' : clientId))).statusCode, 400);
            }
            assert.equal((await handler({...event(), body: '{bad'})).statusCode, 400);
            assert.equal((await handler({...event(), body: undefined})).statusCode, 400);
        });

        await t.test('missing and other-coach clients cannot write a schedule', async () => {
            for (const clientId of ['8', '999']) {
                queries.length = 0;
                assert.equal((await handler(event(input, clientId))).statusCode, 404);
                assert.equal(queries.some((query) => query.sql.startsWith('insert')), false);
                assert.ok(queries.some((query) => query.sql === 'rollback'));
            }
        });

        await t.test('requires access-token authentication and a linked coach', async () => {
            for (const claims of [{}, {sub: 'linked', token_use: 'id'}]) {
                queries.length = 0;
                assert.equal((await handler(event(input, '7', claims))).statusCode, 401);
                assert.equal(queries.length, 0);
            }
            assert.equal((await handler(event(input, '7', {sub: 'unknown', token_use: 'access'}))).statusCode, 403);
        });

        await t.test('rolls back write errors and uses the shared server-error response', async () => {
            queries.length = 0;
            failWrite = true;
            assert.equal((await handler(event())).statusCode, 500);
            assert.ok(queries.some((query) => query.sql === 'rollback'));
        });
    } finally {
        if (previousLocal === undefined) delete process.env.AWS_SAM_LOCAL;
        else process.env.AWS_SAM_LOCAL = previousLocal;
        delete globalThis.__scheduleTestDb;
    }
});
