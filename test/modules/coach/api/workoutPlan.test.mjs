import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {drizzle} from 'drizzle-orm/node-postgres';
import {loadSourceModule} from '../../../helpers/loadSourceModule.mjs';

function createDatabase() {
    const state = {status: 'NEW', notes: 'old notes', exercises: [], clientOwned: true, fail: null};
    const queries = [];
    let lock = Promise.resolve();

    function connection() {
        let unlock;
        let snapshot;

        return {
            release() {},
            async query(config, params = []) {
                const sql = typeof config === 'string' ? config : config.text;
                queries.push({sql, params});

                if (sql === 'begin') return {rows: []};
                if (sql === 'rollback' || sql === 'commit') {
                    if (sql === 'rollback' && snapshot) Object.assign(state, snapshot);
                    unlock?.();
                    return {rows: []};
                }
                if (sql.includes('from "coach"')) {
                    return {rows: params[0] === 'linked' ? [[42, 'linked', 'Test', 'Coach', null, null]] : []};
                }
                if (sql.includes('from "workout_session"')) {
                    assert.match(sql, /inner join "client"/);
                    assert.match(sql, /"workout_session"\."id" = \$1/);
                    assert.match(sql, /"workout_session"\."coach_id" = \$2/);
                    assert.match(sql, /"client"\."coach_id" = \$3/);
                    assert.match(sql, /for update of "workout_session"/);
                    const previous = lock;
                    lock = new Promise((resolve) => { unlock = resolve; });
                    await previous;
                    snapshot = structuredClone(state);
                    return {rows: params[0] === 9 && params[1] === 42 && state.clientOwned ? [[state.status]] : []};
                }
                if (sql.includes('from "coach_exercise"')) {
                    assert.match(sql, /"coach_exercise"\."coach_id" = \$1/);
                    assert.match(sql, /for share/);
                    assert.equal(params[0], 42);
                    return {rows: params.slice(1).filter((id) => [1, 10, 18, 12].includes(id)).map((id) => [id])};
                }
                if (sql.startsWith('delete from "planned_exercise"')) {
                    assert.match(sql, /where "planned_exercise"\."workout_session_id" = \$1/);
                    assert.deepEqual(params, [9]);
                    state.exercises = [];
                    return {rows: []};
                }
                if (sql.startsWith('insert into "planned_exercise"')) {
                    if (state.fail === 'insert') throw new Error('insert failed');
                    assert.match(sql, /"coach_exercise_id"/);
                    assert.doesNotMatch(sql, /dict_exercise_id/);
                    for (let offset = 0; offset < params.length; offset += 7) {
                        state.exercises.push([state.exercises.length + 100, ...params.slice(offset, offset + 7)]);
                    }
                    return {rows: structuredClone(state.exercises)};
                }
                if (sql.startsWith('update "workout_session"')) {
                    if (state.fail === 'update') throw new Error('update failed');
                    assert.match(sql, /where "workout_session"\."id" = \$3/);
                    assert.equal(params[0], 'PLANNED');
                    assert.equal(params[2], 9);
                    [state.status, state.notes] = params;
                    return {rows: []};
                }
                throw new Error(`Unexpected SQL: ${sql}`);
            },
        };
    }

    class PlanTestPool {
        query = connection().query;
        async connect() {
            return connection();
        }
    }

    return {
        state,
        queries,
        db: drizzle(new PlanTestPool()),
    };
}

const databasePlugin = {
    name: 'workout-plan-database',
    setup(context) {
        context.onResolve({filter: /postgresDb\.js$/}, () => ({path: 'db', namespace: 'plan-test'}));
        context.onResolve({filter: /appInitializer\.js$/}, () => ({path: 'init', namespace: 'plan-test'}));
        context.onLoad({filter: /.*/, namespace: 'plan-test'}, (args) => ({
            contents: args.path === 'db'
                ? 'export const getPostgresDb = () => globalThis.__workoutPlanDb;'
                : 'export const initializeApp = async () => {};',
            loader: 'js',
        }));
    },
};

const first = {id: 1, position: 1, sets: 3, reps: 10, weight: 90, coachNotes: 'do your best'};
const second = {...first, id: 10, position: 2, sets: 4, reps: 12, weight: 45.5};
const input = {coachNotes: 'do your best', exercises: [second, first]};
const event = (body = input, workoutId = '9', claims = {sub: 'linked', token_use: 'access'}) => ({
    requestContext: {routeKey: 'PUT /v1/workouts/{workoutId}/plan', authorizer: {jwt: {claims}}},
    pathParameters: {workoutId},
    body: JSON.stringify(body),
});

test('workout plan API validates ownership and replaces the complete plan transactionally', async (t) => {
    const previousLocal = process.env.AWS_SAM_LOCAL;
    delete process.env.AWS_SAM_LOCAL;
    const database = createDatabase();
    globalThis.__workoutPlanDb = database.db;

    try {
        const {handler} = await loadSourceModule('src/modules/coach/workouts/api/index.ts', [databasePlugin]);

        await t.test('saves a NEW workout, returns numeric weights and coach exercise IDs ordered by position', async () => {
            const response = await handler(event());
            assert.equal(response.statusCode, 200);
            assert.deepEqual(JSON.parse(response.body), {
                workoutId: 9, status: 'PLANNED', coachNotes: input.coachNotes, exercises: [first, second],
            });
            assert.equal(database.state.status, 'PLANNED');
            assert.equal(database.state.notes, input.coachNotes);
            assert.equal(database.state.exercises.length, 2);
            assert.ok(database.queries.some(({sql}) => sql === 'commit'));
        });

        await t.test('replaces rather than appends, clears omitted notes/weight and accepts zero weight', async () => {
            const exercise = {id: 18, position: 4, sets: 1, reps: 5};
            const body = {exercises: [exercise, {...first, weight: 0, coachNotes: null}]};
            for (let repeat = 0; repeat < 2; repeat++) {
                const response = await handler(event(body));
                assert.equal(response.statusCode, 200);
                assert.deepEqual(JSON.parse(response.body).exercises, [
                    {...first, weight: 0, coachNotes: null}, {...exercise, weight: null, coachNotes: null},
                ]);
                assert.equal(JSON.parse(response.body).coachNotes, null);
                assert.equal(database.state.notes, null);
                assert.equal(database.state.exercises.length, 2);
            }
            assert.equal((await handler(event({coachNotes: null, exercises: [{...first, weight: null}]}))).statusCode, 200);
        });

        await t.test('allows repeated coach exercises at distinct positions', async () => {
            assert.equal((await handler(event({exercises: [first, {...first, position: 2}]}))).statusCode, 200);
            assert.equal(database.state.exercises.length, 2);
        });

        await t.test('rejects invalid bodies and paths before opening a transaction', async () => {
            const invalid = [
                null, [], {}, {...input, exercises: []}, {...input, coachId: 99},
                {...input, exercises: [first, {...second, position: 1}]},
                ...[
                    {id: 0}, {id: Number.MAX_SAFE_INTEGER + 1}, {id: '1'}, {position: 0},
                    {sets: 0}, {sets: 1.5}, {sets: 2_147_483_648}, {reps: -1},
                    {weight: -1}, {weight: '45'}, {rest: 90}, {coachNotes: 3},
                ].map((patch) => ({exercises: [{...first, ...patch}]})),
            ];
            for (const body of invalid) {
                database.queries.length = 0;
                assert.equal((await handler(event(body))).statusCode, 400, JSON.stringify(body));
                assert.ok(!database.queries.some(({sql}) => sql === 'begin'));
            }
            for (const id of ['', '0', '-1', 'abc', '1.5', '9007199254740992', undefined]) {
                assert.equal((await handler({...event(), pathParameters: {workoutId: id}})).statusCode, 400);
            }
            assert.equal((await handler({...event(), body: '{'})).statusCode, 400);
            assert.equal((await handler({...event(), body: undefined})).statusCode, 400);
        });

        await t.test('enforces authentication, workout/client ownership and exercise ownership', async () => {
            assert.equal((await handler(event(input, '9', {}))).statusCode, 401);
            assert.equal((await handler(event(input, '9', {sub: 'unlinked', token_use: 'access'}))).statusCode, 403);
            assert.equal((await handler(event(input, '999'))).statusCode, 404);
            database.state.clientOwned = false;
            assert.equal((await handler(event())).statusCode, 404);
            database.state.clientOwned = true;
            const before = structuredClone(database.state);
            assert.equal((await handler(event({exercises: [{...first, id: 999}]}))).statusCode, 400);
            assert.deepEqual(database.state, before);
        });

        await t.test('rejects all protected statuses without changing exercises or notes', async () => {
            for (const status of ['IN_PROGRESS', 'PENDING', 'COMPLETED', 'CANCELLED']) {
                database.state.status = status;
                const before = structuredClone(database.state);
                assert.equal((await handler(event())).statusCode, 409);
                assert.deepEqual(database.state, before);
            }
            database.state.status = 'PLANNED';
        });

        await t.test('rolls back deletions, inserts, notes and status when a write fails', async () => {
            for (const failure of ['insert', 'update']) {
                database.state.status = 'NEW';
                database.state.fail = failure;
                const before = structuredClone(database.state);
                assert.equal((await handler(event())).statusCode, 500);
                assert.deepEqual(database.state, before);
            }
            database.state.fail = null;
        });

        await t.test('concurrent saves wait for the workout lock and leave one complete plan', async () => {
            const responses = await Promise.all([
                handler(event({coachNotes: 'first', exercises: [first]})),
                handler(event({coachNotes: 'second', exercises: [second]})),
            ]);
            assert.deepEqual(responses.map((response) => response.statusCode), [200, 200]);
            assert.deepEqual(responses.map((response) => JSON.parse(response.body).exercises), [[first], [second]]);
            assert.equal(database.state.notes, 'second');
            assert.equal(database.state.exercises.length, 1);
            assert.equal(database.state.exercises[0][2], second.id);
        });
    } finally {
        delete globalThis.__workoutPlanDb;
        if (previousLocal === undefined) delete process.env.AWS_SAM_LOCAL;
        else process.env.AWS_SAM_LOCAL = previousLocal;
    }
});
