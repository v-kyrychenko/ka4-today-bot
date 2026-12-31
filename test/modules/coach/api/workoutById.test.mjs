import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {drizzle} from 'drizzle-orm/node-postgres';
import {loadSourceModule} from '../../../helpers/loadSourceModule.mjs';

const accessClaims = {sub: 'linked', token_use: 'access'};
const pressCatalog = [
    {en: 'Press', uk: 'Жим'},
    {en: ['Lower slowly'], uk: ['Опускай повільно']},
    ['press.jpg'],
    'https://example.com/press',
];
const rowCatalog = [{en: 'Row'}, {en: ['Pull back']}, null, null];
const pressContent = {
    id: 71, name: 'Жим', instructions: ['Опускай повільно'], images: ['press.jpg'], videoUrl: 'https://example.com/press',
};
const rowContent = {id: 72, name: 'Row', instructions: ['Pull back'], images: [], videoUrl: null};
const rows = [
    joinedRow(['9', '12', '42', '7', 'PLANNED', 'Keep pace'], '42',
        ['101', '9', '71', 1, 3, 8, '45.50', null], pressCatalog),
    joinedRow(['9', '12', '42', '7', 'PLANNED', 'Keep pace'], '42',
        ['102', '9', '72', 3, 2, 5, null, 'Slowly'], rowCatalog),
    joinedRow(['9', '12', '42', '7', 'PLANNED', 'Keep pace'], '42', ['103', '9', '74', 4, 1, 5, null, null]),
    joinedRow(['10', '12', '42', '7', 'NEW', null], '42'),
    joinedRow(['11', null, '42', '7', 'COMPLETED', null], '42',
        ['104', '11', '72', 1, 2, 6, null, null], rowCatalog),
    joinedRow(['20', null, '84', '8', 'PLANNED', null], '84'),
    joinedRow(['21', null, '42', '8', 'PLANNED', null], '84'),
];

const performedRows = [
    ['201', '9', '71', 3, 7, '42.50', 'Reduced weight', ...pressCatalog],
    ['202', '9', '71', 1, 4, '40.00', null, ...pressCatalog],
    ['203', '9', '73', 1, 0, null, 'Unplanned exercise', {en: 'Pull-up'}, {en: ['Pull up']}, null, null],
    ['204', '11', '72', 2, 6, '20.00', null, ...rowCatalog],
    ['205', '20', '74', 3, 10, '30.00', 'Foreign result'],
];

function joinedRow(session, clientCoachId, exercise = Array(8).fill(null), catalog = Array(4).fill(null)) {
    const [id, scheduleId, coachId, clientId, status, coachNotes] = session;
    return [
        id, scheduleId, coachId, clientId, '2026-11-28 08:30:00', status, coachNotes, ['chest'],
        clientId, clientCoachId, 'Test', 'Client', 'ACTIVE', null, '2000-01-01',
        '2026-12-04 08:15:30', null, 'strength', null, 'male', null, 'beginner',
        'a1457c5b-f7d7-4fe6-8826-9795ecc2851a',
        ...exercise,
        ...catalog,
    ];
}

function selectRows(config, params) {
    if (config.text.includes('from "coach"')) {
        return {rows: params[0] === 'linked' ? [[42, 'linked', 'Test', 'Coach', null, null]] : []};
    }

    const matchingSessions = rows.filter((row) => Number(row[0]) === params[0]
        && Number(row[2]) === params[1] && Number(row[9]) === params[2]);

    if (config.text.includes('inner join "performed_exercise"')) {
        return {rows: performedRows.filter((row) => matchingSessions.some((session) => session[0] === row[1]))};
    }

    return {rows: matchingSessions};
}

function event(id, claims = accessClaims) {
    return {
        requestContext: {routeKey: 'GET /v1/workouts/{workoutId}', authorizer: {jwt: {claims}}},
        pathParameters: {workoutId: id},
    };
}

const plugin = {
    name: 'workout-detail-database',
    setup(context) {
        context.onResolve({filter: /postgresDb\.js$/}, () => ({path: 'db', namespace: 'detail-test'}));
        context.onResolve({filter: /appInitializer\.js$/}, () => ({path: 'init', namespace: 'detail-test'}));
        context.onLoad({filter: /.*/, namespace: 'detail-test'}, ({path}) => ({
            contents: path === 'db'
                ? 'export const getPostgresDb = () => globalThis.__workoutDetailDb;'
                : 'export const initializeApp = async () => {};',
            loader: 'js',
        }));
    },
};

test('workout detail reads the owned session, plan and results through the API handler', async (t) => {
    const previousLocal = process.env.AWS_SAM_LOCAL;
    delete process.env.AWS_SAM_LOCAL;
    const queries = [];
    const workoutQueries = () => queries.filter((query) => query.sql.includes('from "workout_session"'));
    globalThis.__workoutDetailDb = drizzle({
        async query(config, params) {
            queries.push({sql: config.text, params});
            return selectRows(config, params);
        },
    });

    try {
        const {handler} = await loadSourceModule('src/modules/coach/workouts/api/index.ts', [plugin]);

        await t.test('returns ordered plans and results with nested localized exercises', async () => {
            queries.length = 0;
            const response = await handler(event('9'));
            assert.equal(response.statusCode, 200);
            assert.equal(response.headers?.['X-Total-Count'], undefined);
            assert.deepEqual(JSON.parse(response.body), {
                id: 9, workoutScheduleId: 12, coachId: 42, clientId: 7,
                scheduledAt: '2026-11-28T08:30:00+02:00', status: 'PLANNED', coachNotes: 'Keep pace', tags: ['chest'],
                client: {id: 7, coachId: 42, firstName: 'Test', lastName: 'Client', status: 'ACTIVE'},
                planed: [
                    {
                        position: 1, sets: 3, reps: 8, weight: 45.5, coachNotes: null,
                        exercise: pressContent,
                    },
                    {
                        position: 3, sets: 2, reps: 5, weight: null, coachNotes: 'Slowly',
                        exercise: rowContent,
                    },
                ],
                performed: [
                    {
                        position: 1, sets: 3, reps: 7, weight: 42.5, coachNotes: 'Reduced weight',
                        exercise: pressContent,
                    },
                    {position: 2, sets: 1, reps: 4, weight: 40, coachNotes: null, exercise: pressContent},
                    {
                        position: 3, sets: 1, reps: 0, weight: null, coachNotes: 'Unplanned exercise',
                        exercise: {id: 73, name: 'Pull-up', instructions: ['Pull up'], images: [], videoUrl: null},
                    },
                ],
            });
            assert.equal(workoutQueries().length, 2);
            const [lookup, results] = workoutQueries();
            assert.deepEqual(lookup.params, [9, 42, 42]);
            assert.match(lookup.sql, /inner join "client" on "client"\."id" = "workout_session"\."client_id"/);
            assert.match(lookup.sql, /left join "planned_exercise" on "planned_exercise"\."workout_session_id"/);
            assert.match(lookup.sql, /"coach_exercise"\."id" = "planned_exercise"\."coach_exercise_id"/);
            assert.match(lookup.sql, /"coach_exercise"\."coach_id" = "workout_session"\."coach_id"/);
            assert.match(lookup.sql, /"workout_session"\."id" = \$1/);
            assert.match(lookup.sql, /"workout_session"\."coach_id" = \$2/);
            assert.match(lookup.sql, /"client"\."coach_id" = \$3/);
            assert.match(lookup.sql, /order by "planned_exercise"\."position" asc/);
            assert.deepEqual(results.params, [9, 42, 42]);
            assert.match(results.sql, /inner join "performed_exercise" on "performed_exercise"\."workout_session_id"/);
            assert.match(results.sql, /"coach_exercise"\."id" = "performed_exercise"\."coach_exercise_id"/);
            assert.match(results.sql, /"coach_exercise"\."coach_id" = "workout_session"\."coach_id"/);
            assert.match(results.sql, /"workout_session"\."id" = \$1/);
            assert.match(results.sql, /"workout_session"\."coach_id" = \$2/);
            assert.match(results.sql, /"client"\."coach_id" = \$3/);
            assert.match(results.sql, /order by "performed_exercise"\."id" asc/);
            assert.equal(queries.every((query) => query.sql.startsWith('select ')), true);
        });

        await t.test('reads unplanned and detached historical sessions without list filters', async () => {
            for (const [id, expectedStatus, scheduleId] of [['10', 'NEW', 12], ['11', 'COMPLETED', null]]) {
                const request = {...event(id), queryStringParameters: {from: '2099-01-01', status: 'PLANNED'}};
                const response = await handler(request);
                assert.equal(response.statusCode, 200);
                const workout = JSON.parse(response.body);
                assert.equal(workout.status, expectedStatus);
                assert.equal(workout.workoutScheduleId, scheduleId);
                assert.deepEqual(workout.planed, id === '10' ? [] : [{
                    position: 1, sets: 2, reps: 6, weight: null, coachNotes: null,
                    exercise: rowContent,
                }]);
                assert.deepEqual(workout.performed, id === '10' ? [] : [
                    {position: 1, sets: 2, reps: 6, weight: 20, coachNotes: null, exercise: rowContent},
                ]);
            }
        });

        await t.test('accepts English and rejects unsupported languages', async () => {
            const english = await handler({...event('9'), queryStringParameters: {lang: 'en'}});
            assert.equal(english.statusCode, 200);
            const workout = JSON.parse(english.body);
            for (const [press] of [workout.planed, workout.performed]) {
                assert.equal(press.exercise.name, 'Press');
                assert.deepEqual(press.exercise.instructions, ['Lower slowly']);
            }

            queries.length = 0;
            assert.equal((await handler({...event('9'), queryStringParameters: {lang: 'ru'}})).statusCode, 400);
            assert.equal(workoutQueries().length, 0);
        });

        await t.test('uses the same 404 for missing workouts and either ownership mismatch', async () => {
            queries.length = 0;
            const missing = await handler(event('99'));
            assert.equal(missing.statusCode, 404);
            for (const id of ['20', '21']) {
                const response = await handler(event(id));
                assert.equal(response.statusCode, 404);
                assert.equal(response.body, missing.body);
            }
            assert.equal(queries.some((query) => query.sql.includes('performed_exercise')), false);
        });

        await t.test('rejects invalid path IDs before querying workouts', async () => {
            queries.length = 0;
            for (const id of [undefined, '0', '-1', '1.5', 'invalid', '9007199254740992']) {
                assert.equal((await handler(event(id))).statusCode, 400, String(id));
            }
            assert.equal(workoutQueries().length, 0);
        });

        await t.test('requires an access token and a linked coach', async () => {
            queries.length = 0;
            for (const [claims, status] of [[{}, 401], [{sub: 'linked', token_use: 'id'}, 401], [
                {sub: 'unknown', token_use: 'access'}, 403,
            ]]) {
                assert.equal((await handler(event('9', claims))).statusCode, status);
            }
            assert.equal(workoutQueries().length, 0);
        });
    } finally {
        if (previousLocal === undefined) delete process.env.AWS_SAM_LOCAL;
        else process.env.AWS_SAM_LOCAL = previousLocal;
        delete globalThis.__workoutDetailDb;
    }
});
