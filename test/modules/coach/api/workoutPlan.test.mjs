import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {drizzle} from 'drizzle-orm/node-postgres';
import {loadSourceModule} from '../../../helpers/loadSourceModule.mjs';

function createDatabase() {
    const state = {
        status: 'NEW', notes: 'old notes', exercises: [], performed: [], clientOwned: true, fail: null,
        scheduledAt: '2026-12-01 13:00:00',
    };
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
                    if (!sql.includes('for update')) return readWorkout(sql, params, state);
                    assert.match(sql, /for update of "workout_session"/);
                    const previous = lock;
                    lock = new Promise((resolve) => { unlock = resolve; });
                    await previous;
                    snapshot = structuredClone(state);
                    return {rows: params[0] === 9 && params[1] === 42 && state.clientOwned
                        ? [[state.status, state.notes]]
                        : []};
                }
                if (sql.includes('from "coach_exercise"')) {
                    assert.match(sql, /"coach_exercise"\."coach_id" = \$1/);
                    assert.match(sql, /for share/);
                    assert.equal(params[0], 42);
                    return {rows: params.slice(1).filter((id) => [1, 10, 18, 12].includes(id)).map((id) => [id])};
                }
                if (sql.includes('from "performed_exercise"')) {
                    assert.deepEqual(params, [9, 1]);
                    return {rows: state.performed.slice(0, 1).map(([id]) => [id])};
                }
                if (sql.startsWith('select ') && sql.includes('from "planned_exercise"')) {
                    assert.deepEqual(params, [9]);
                    return {rows: state.exercises.map((row) => [row[2]])};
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
                if (sql.startsWith('insert into "performed_exercise"')) {
                    if (state.fail === 'resultInsert') throw new Error('result insert failed');
                    for (let offset = 0; offset < params.length; offset += 6) {
                        assert.equal(params[offset], 9);
                        state.performed.push([state.performed.length + 200, ...params.slice(offset, offset + 6)]);
                    }
                    return {rows: structuredClone(state.performed).reverse()};
                }
                if (sql.startsWith('update "workout_session"')) {
                    if (state.fail === 'update') throw new Error('update failed');
                    assert.match(sql, /where "workout_session"\."id" = \$3/);
                    assert.ok(['PLANNED', 'COMPLETED'].includes(params[0]));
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

function readWorkout(sql, params, state) {
    assert.deepEqual(params, [9, 42, 42]);
    const catalog = [{en: 'Press'}, {en: ['Lower slowly']}, null, null];

    if (sql.includes('inner join "performed_exercise"')) {
        return {rows: state.performed.map((row) => [...row, ...catalog])};
    }

    const sessionAndClient = [
        9, null, 42, 7, state.scheduledAt, state.status, state.notes, [],
        7, 42, 'Test', 'Client', 'ACTIVE', null, '2000-01-01',
        '2026-12-04 08:15:30', null, 'strength', null, 'male', null, 'beginner',
        'a1457c5b-f7d7-4fe6-8826-9795ecc2851a',
    ];
    const exercises = state.exercises.toSorted((left, right) => left[3] - right[3]);

    return {rows: exercises.map((row) => [...sessionAndClient, ...row, ...catalog])};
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

function resultsEvent(body, workoutId, claims) {
    const request = event(body, workoutId, claims);
    request.requestContext.routeKey = 'PUT /v1/workouts/{workoutId}/results';
    return request;
}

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

test('workout results API completes an owned planned workout transactionally', async (t) => {
    const previousLocal = process.env.AWS_SAM_LOCAL;
    delete process.env.AWS_SAM_LOCAL;
    const {db, state, queries} = createDatabase();
    globalThis.__workoutPlanDb = db;

    try {
        const {handler} = await loadSourceModule('src/modules/coach/workouts/api/index.ts', [databasePlugin]);
        const plan = await handler(event({coachNotes: 'Plan note', exercises: [
            first, second, {...first, position: 3},
        ]}));
        assert.equal(plan.statusCode, 200);
        const planned = structuredClone(state.exercises);
        const plannedState = structuredClone(state);
        const reset = () => Object.assign(state, structuredClone(plannedState));
        const actual = {id: 1, position: 4, sets: 3, reps: 9, weight: 87.5, coachNotes: 'Last set was difficult'};
        const body = {coachNotes: 'Results note', exercises: [actual, {id: 1, position: 1, sets: 0, reps: 0}]};

        await t.test('saves past and future workouts, appends notes and reads back only the actuals in performed', async () => {
            for (const scheduledAt of ['2000-01-01 13:00:00', '2099-12-01 13:00:00']) {
                reset();
                state.scheduledAt = scheduledAt;
                const response = await handler(resultsEvent(body));
                assert.equal(response.statusCode, 200);
                const saved = JSON.parse(response.body);
                assert.deepEqual(saved, {
                    workoutId: 9, status: 'COMPLETED', coachNotes: 'Plan note\n\nResults note',
                    performed: [
                        {id: 1, position: 1, sets: 0, reps: 0, weight: null, coachNotes: null},
                        {...actual, position: 2},
                    ],
                });
                assert.equal(state.status, 'COMPLETED');
                assert.deepEqual(state.exercises, planned);
                const get = event();
                get.requestContext.routeKey = 'GET /v1/workouts/{workoutId}';
                const detailResponse = await handler(get);
                assert.equal(detailResponse.statusCode, 200);
                const detail = JSON.parse(detailResponse.body);
                assert.equal(detail.status, saved.status);
                assert.equal(detail.coachNotes, saved.coachNotes);
                const plannedPositions = detail.planed.map(({exercise, position}) => [exercise.id, position]);
                assert.deepEqual(plannedPositions, [[1, 1], [10, 2], [1, 3]]);
                const actuals = detail.performed.map(({exercise, position, sets, reps, weight, coachNotes}) => ({
                    id: exercise.id, position, sets, reps, weight, coachNotes,
                }));
                assert.deepEqual(actuals, saved.performed);
            }
        });

        await t.test('accepts zero performed exercises and keeps the existing note for absent or blank input', async () => {
            for (const coachNotes of [undefined, null, '  \n']) {
                reset();
                const response = await handler(resultsEvent({coachNotes, exercises: []}));
                assert.equal(response.statusCode, 200);
                assert.deepEqual(JSON.parse(response.body), {
                    workoutId: 9, status: 'COMPLETED', coachNotes: 'Plan note', performed: [],
                });
                assert.deepEqual(state.performed, []);
            }
        });

        await t.test('rejects invalid input, unplanned exercises and excess occurrences', async () => {
            reset();
            for (const invalid of [
                {...body, coachId: 42},
                {exercises: [actual, actual]},
                {exercises: [{...actual, position: 0}]},
                {exercises: [{...actual, sets: -1}]},
                {exercises: [{...actual, weight: '45'}]},
            ]) {
                queries.length = 0;
                assert.equal((await handler(resultsEvent(invalid))).statusCode, 400);
                assert.ok(!queries.some(({sql}) => sql === 'begin'));
            }
            assert.equal((await handler(resultsEvent(body, '9007199254740992'))).statusCode, 400);
            assert.equal((await handler({...resultsEvent(body), body: '{'})).statusCode, 400);
            for (const exercises of [
                [{...actual, id: 18}],
                [{...actual, id: 999}],
                [actual, {...actual, position: 5}, {...actual, position: 6}],
            ]) {
                assert.equal((await handler(resultsEvent({exercises}))).statusCode, 400);
            }
            assert.deepEqual(state, plannedState);
        });

        await t.test('enforces authentication, ownership and eligible status, and protects existing rows', async () => {
            reset();
            assert.equal((await handler(resultsEvent(body, '9', {}))).statusCode, 401);
            assert.equal((await handler(resultsEvent(body, '9', {sub: 'unlinked', token_use: 'access'}))).statusCode, 403);
            assert.equal((await handler(resultsEvent(body, '99'))).statusCode, 404);
            state.clientOwned = false;
            assert.equal((await handler(resultsEvent(body))).statusCode, 404);
            reset();
            for (const status of ['NEW', 'PENDING', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']) {
                state.status = status;
                const response = await handler(resultsEvent(body));
                assert.equal(response.statusCode, 409);
                assert.equal(JSON.parse(response.body).code, 'WORKOUT_RESULTS_NOT_EDITABLE');
            }
            reset();
            state.performed = [[200, 9, 1, 1, 1, null, 'Existing']];
            const before = structuredClone(state);
            assert.equal((await handler(resultsEvent(body))).statusCode, 409);
            assert.deepEqual(state, before);
        });

        await t.test('rolls back results and status on insert or update failure', async () => {
            for (const fail of ['resultInsert', 'update']) {
                reset();
                state.fail = fail;
                const before = structuredClone(state);
                assert.equal((await handler(resultsEvent(body))).statusCode, 500);
                assert.deepEqual(state, before);
            }
        });

        await t.test('serializes duplicate saves and concurrent plan edits on the same row lock', async () => {
            reset();
            const duplicate = await Promise.all([handler(resultsEvent(body)), handler(resultsEvent(body))]);
            assert.deepEqual(duplicate.map(({statusCode}) => statusCode), [200, 409]);
            assert.equal(state.performed.length, 2);
            assert.equal(state.notes, 'Plan note\n\nResults note');

            reset();
            const resultFirst = await Promise.all([handler(resultsEvent(body)), handler(event())]);
            assert.deepEqual(resultFirst.map(({statusCode}) => statusCode), [200, 409]);
            assert.deepEqual(state.exercises, planned);

            reset();
            const planFirst = await Promise.all([
                handler(event({exercises: [second]})),
                handler(resultsEvent(body)),
            ]);
            assert.deepEqual(planFirst.map(({statusCode}) => statusCode), [200, 400]);
            assert.equal(state.status, 'PLANNED');
            assert.deepEqual(state.performed, []);
        });
    } finally {
        delete globalThis.__workoutPlanDb;
        if (previousLocal === undefined) delete process.env.AWS_SAM_LOCAL;
        else process.env.AWS_SAM_LOCAL = previousLocal;
    }
});
