import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {drizzle} from 'drizzle-orm/node-postgres';
import {loadSourceModule} from '../../../helpers/loadSourceModule.mjs';

function createDatabase() {
    let schedules = [];
    let sessions = [];
    let snapshot;
    let failSessions = false;
    let nextScheduleId = 1;
    const queries = [];
    const arrayValue = (encoded) => [...encoded.matchAll(/"(?:\\.|[^"\\])*"/g)].map(([entry]) => JSON.parse(entry));
    const connection = {
        release() {},
        async query(config, params = []) {
            const sql = typeof config === 'string' ? config : config.text;
            queries.push({sql, params});

            if (sql === 'begin') {
                snapshot = structuredClone({schedules, sessions});
            }

            if (sql === 'rollback') {
                ({schedules, sessions} = snapshot);
            }

            if (sql.includes('from "coach"')) {
                return {rows: params[0] === 'linked' ? [[42, 'linked', 'Test', 'Coach', null, null]] : []};
            }

            if (sql.includes('from "client"')) {
                assert.match(sql, /"client"\."id" = \$1 and "client"\."coach_id" = \$2/);

                if (sql.includes('left join "workout_schedule"')) {
                    assert.match(sql, /"workout_schedule"\."client_id" = "client"\."id"/);
                    assert.match(sql, /order by "workout_schedule"\."id" asc/);

                    if (params[0] !== 7 || params[1] !== 42) {
                        return {rows: []};
                    }

                    const rows = schedules.filter((row) => row[1] === params[0]).sort((a, b) => a[0] - b[0]);
                    return {rows: rows.length > 0 ? rows : [[null, null, null, null, null]]};
                }

                assert.match(sql, /for update/);

                return {rows: params[0] === 7 && params[1] === 42 ? [[7]] : []};
            }

            if (sql.startsWith('select') && sql.includes('from "workout_schedule"')) {
                if (sql.includes('max(')) {
                    assert.match(sql, /left join "workout_session"/);
                    assert.match(sql, /group by "workout_schedule"\."id", "client"\."coach_id"/);
                    assert.doesNotMatch(sql, /where.*status/);

                    if (params.length > 0) {
                        assert.match(sql, /where "client"\."coach_id" = \$1/);
                    }

                    const candidates = schedules.filter(
                        (row) => params.length === 0 || (row[1] === 7 ? 42 : 99) === params[0],
                    );

                    return {
                        rows: candidates.map((row) => [
                            ...row,
                            row[1] === 7 ? 42 : 99,
                            sessions.filter((session) => session.scheduleId === row[0])
                                .map((session) => session.at)
                                .sort()
                                .at(-1) ?? null,
                        ]),
                    };
                }

                return {rows: schedules.map((row) => [...row])};
            }

            if (sql.startsWith('delete from "workout_session"')) {
                assert.match(sql, /"status" = \$\d+ and "workout_session"\."scheduled_at" > \$\d+/);
                assert.doesNotMatch(sql, /planned_exercise|performed_exercise|coach_notes/);
                const ids = params.slice(0, -2);
                const [status, now] = params.slice(-2);
                sessions = sessions.filter(
                    (session) =>
                        !(ids.includes(session.scheduleId) && session.status === status && `${session.at}.000` > now),
                );
            }

            if (sql.startsWith('delete from "workout_schedule"')) {
                schedules = schedules.filter((row) => !params.includes(row[0]));
                sessions.forEach((session) => {
                    if (params.includes(session.scheduleId)) {
                        session.scheduleId = null;
                    }
                });
            }

            if (sql.startsWith('insert into "workout_schedule"')) {
                assert.match(sql, /on conflict \("client_id","day_of_week"\) do update set/);
                const existing = schedules.find((row) => row[1] === params[0] && row[2] === params[1]);
                const row = [
                    existing?.[0] ?? nextScheduleId++,
                    params[0],
                    params[1],
                    `${params[2]}:00`,
                    arrayValue(params[3]),
                ];
                schedules = schedules.filter(([id]) => id !== row[0]);
                schedules.push(row);

                return {rows: [row]};
            }

            if (sql.startsWith('insert into "workout_session"')) {
                if (failSessions) {
                    throw new Error('simulated session insert failure');
                }

                assert.match(sql, /on conflict \("workout_schedule_id","scheduled_at"\) do nothing/);
                const inserted = [];

                for (let offset = 0; offset < params.length; offset += 6) {
                    const [scheduleId, coachId, clientId, at, status, tags] = params.slice(offset, offset + 6);

                    if (sessions.some((session) => session.scheduleId === scheduleId && session.at === at)) {
                        continue;
                    }

                    sessions.push({scheduleId, coachId, clientId, at, status, tags: arrayValue(tags)});
                    inserted.push([sessions.length]);
                }

                return {rows: inserted};
            }

            return {rows: []};
        },
    };

    return {
        db: drizzle({
            query: connection.query.bind(connection),
            async connect() {
                return connection;
            },
        }),
        get schedules() {
            return schedules;
        },
        get sessions() {
            return sessions;
        },
        set sessions(next) {
            sessions = next;
        },
        set failSessions(next) {
            failSessions = next;
        },
        queries,
    };
}

const databasePlugin = {
    name: 'schedule-database',
    setup(context) {
        context.onResolve({filter: /postgresDb\.js$/}, () => ({path: 'db', namespace: 'schedule-test'}));
        context.onResolve({filter: /appInitializer\.js$/}, () => ({path: 'init', namespace: 'schedule-test'}));
        context.onLoad({filter: /.*/, namespace: 'schedule-test'}, (args) => ({
            contents:
                args.path === 'db'
                    ? 'export const getPostgresDb = () => globalThis.__scheduleTestDb;'
                    : 'export const initializeApp = async () => {};',
            loader: 'js',
        }));
    },
};

const monday = {dayOfWeek: 'MON', startTime: '08:30', tags: ['preset', 'custom']};
const tuesday = {...monday, dayOfWeek: 'TUE'};
const now = new Date('2026-12-05T06:00:00Z');

test('weekly schedule API and transactional replanning', async (t) => {
    const previousLocal = process.env.AWS_SAM_LOCAL;
    delete process.env.AWS_SAM_LOCAL;
    const database = createDatabase();
    globalThis.__scheduleTestDb = database.db;

    try {
        const {handler} = await loadSourceModule('src/modules/coach/workouts/api/index.ts', [databasePlugin]);
        const {workoutScheduleRepository} = await loadSourceModule(
            'src/modules/coach/workouts/repository/workoutScheduleRepository.ts',
            [databasePlugin],
        );
        const {extendWorkoutSessionHorizon} = await loadSourceModule(
            'src/modules/coach/workouts/application/extendWorkoutSessionHorizon.ts',
            [databasePlugin],
        );
        const {workoutSessionRepository} = await loadSourceModule(
            'src/modules/coach/workouts/repository/workoutSessionRepository.ts',
            [databasePlugin],
        );
        const save = (input) => workoutScheduleRepository.save({coachId: 42, clientId: 7, input}, now);
        const event = (body, clientId = '7', claims = {sub: 'linked', token_use: 'access'}) => ({
            requestContext: {routeKey: 'PUT /v1/clients/{clientId}/schedule', authorizer: {jwt: {claims}}},
            pathParameters: {clientId},
            body: JSON.stringify(body),
        });
        const getEvent = (clientId = '7', claims = {sub: 'linked', token_use: 'access'}) => ({
            requestContext: {routeKey: 'GET /v1/clients/{clientId}/schedule', authorizer: {jwt: {claims}}},
            pathParameters: {clientId},
        });

        await t.test('reads an empty schedule for an owned client and enforces access', async () => {
            const response = await handler(getEvent());
            assert.equal(response.statusCode, 200);
            assert.deepEqual(JSON.parse(response.body), []);
            assert.equal((await handler(getEvent('8'))).statusCode, 404);
            assert.equal((await handler(getEvent('invalid'))).statusCode, 400);
            assert.equal((await handler(getEvent('7', {}))).statusCode, 401);
            assert.equal((await handler(getEvent('7', {sub: 'unknown', token_use: 'access'}))).statusCode, 403);
        });

        await t.test('creates multiple weekdays and immediately generates the full horizon', async () => {
            const saved = await save([tuesday, monday]);
            assert.deepEqual(
                saved.map((schedule) => schedule.dayOfWeek),
                ['TUE', 'MON'],
            );
            assert.equal(database.sessions.length, 4);
            assert.ok(
                database.sessions.every(
                    (session) => session.status === 'NEW' && session.coachId === 42 && session.clientId === 7,
                ),
            );
            assert.deepEqual(database.sessions[0].tags, ['preset', 'custom']);
            assert.ok(database.queries.some(({sql}) => sql === 'commit'));
        });

        await t.test('reads the saved weekly schedule without changing sessions', async () => {
            const firstQuery = database.queries.length;
            const response = await handler(getEvent());
            assert.equal(response.statusCode, 200);
            assert.deepEqual(JSON.parse(response.body), [
                {id: 1, clientId: 7, ...tuesday},
                {id: 2, clientId: 7, ...monday},
            ]);
            assert.equal(database.queries.slice(firstQuery).length, 2);
            assert.ok(database.queries.slice(firstQuery).every(({sql}) => sql.startsWith('select')));
        });

        await t.test('identical replacement keeps IDs and sessions without duplicates', async () => {
            const before = structuredClone(database.sessions);
            const ids = database.schedules.map(([id]) => id)
                .sort();
            await save([monday, tuesday]);
            assert.deepEqual(database.schedules.map(([id]) => id)
                .sort(), ids);
            assert.deepEqual(database.sessions, before);
        });

        await t.test('time and tag edits preserve protected lifecycle data and historical NEW sessions', async () => {
            const mondayId = database.schedules.find((row) => row[2] === 'MON')[0];
            const protectedSessions = ['PLANNED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'].map((status, index) => ({
                scheduleId: mondayId,
                at: `2026-12-${String(7 + index)
                    .padStart(2, '0')} 08:30:00`,
                status,
                exercises: ['keep'],
                coachNotes: 'keep',
            }));
            protectedSessions.push({scheduleId: mondayId, at: '2026-12-01 08:30:00', status: 'NEW'});
            database.sessions.push(...structuredClone(protectedSessions));
            const otherDay = structuredClone(database.sessions.filter((session) => session.scheduleId !== mondayId));
            await save([{...monday, startTime: '09:45', tags: ['changed']}, tuesday]);
            assert.ok(
                protectedSessions.every((session) =>
                    database.sessions.some((actual) => JSON.stringify(actual) === JSON.stringify(session)),
                ),
            );
            assert.deepEqual(
                database.sessions.filter((session) => session.scheduleId !== mondayId),
                otherDay,
            );
            const generated = database.sessions.filter(
                (session) => session.scheduleId === mondayId && session.status === 'NEW' && session.at > '2026-12-05',
            );
            assert.equal(generated.length, 2);
            assert.ok(generated.every((session) => session.at.endsWith('09:45:00') && session.tags[0] === 'changed'));
        });

        await t.test(
            'tag-only changes replan NEW sessions using the full horizon despite a preserved later session',
            async () => {
                const mondayId = database.schedules.find((row) => row[2] === 'MON')[0];
                database.sessions.push({scheduleId: mondayId, at: '2026-12-28 09:45:00', status: 'PLANNED'});
                database.sessions.push({scheduleId: mondayId, at: '2026-12-07 09:45:00', status: 'PLANNED'});
                await save([{...monday, startTime: '09:45', tags: ['tag-only']}, tuesday]);
                assert.equal(
                    database.sessions.filter(
                        (session) =>
                            session.scheduleId === mondayId &&
                            session.status === 'NEW' &&
                            session.tags?.[0] === 'tag-only',
                    ).length,
                    1,
                );
            },
        );

        await t.test(
            'weekday moves remove old recurrence while preserving its history and protected sessions',
            async () => {
                const mondayId = database.schedules.find((row) => row[2] === 'MON')[0];
                await save([tuesday, {...monday, dayOfWeek: 'WED'}]);
                assert.equal(
                    database.schedules.some((row) => row[0] === mondayId),
                    false,
                );
                assert.equal(
                    database.sessions.some((session) => session.scheduleId === mondayId),
                    false,
                );
                assert.ok(
                    database.sessions.some((session) => session.scheduleId === null && session.status === 'PLANNED'),
                );
                assert.ok(database.sessions.some((session) => session.at === '2026-12-01 08:30:00'));
                assert.equal(
                    database.sessions.filter((session) => session.status === 'NEW' && session.scheduleId !== null)
                        .length,
                    4,
                );
            },
        );

        await t.test('empty array clears recurrences and future NEW sessions only', async () => {
            const preserved = structuredClone(database.sessions.filter((session) => session.scheduleId === null));
            assert.deepEqual(await save([]), []);
            assert.equal(database.schedules.length, 0);
            assert.deepEqual(database.sessions, preserved);
            assert.deepEqual(await extendWorkoutSessionHorizon({now}), {
                scheduleCount: 0,
                insertedCount: 0,
                horizonDate: '2026-12-19',
            });
        });

        await t.test('session insert failure rolls back the schedule replacement and session deletions', async () => {
            await save([monday]);
            const before = structuredClone({schedules: database.schedules, sessions: database.sessions});
            database.failSessions = true;
            await assert.rejects(
                save([{...monday, startTime: '12:00'}]),
                (error) => error.cause?.message === 'simulated session insert failure',
            );
            assert.deepEqual({schedules: database.schedules, sessions: database.sessions}, before);
            await assert.rejects(save([{...monday, dayOfWeek: 'WED'}]));
            assert.deepEqual({schedules: database.schedules, sessions: database.sessions}, before);
            assert.equal((await handler(event([{...monday, startTime: '12:00'}]))).statusCode, 500);
            database.failSessions = false;
        });

        await t.test(
            'API accepts weekly arrays, preserves response order, and rejects duplicate weekdays',
            async () => {
                const response = await handler(event([tuesday, monday]));
                assert.equal(response.statusCode, 200);
                assert.deepEqual(
                    JSON.parse(response.body)
                        .map(({dayOfWeek}) => dayOfWeek),
                    ['TUE', 'MON'],
                );
                assert.equal((await handler(event([]))).statusCode, 200);

                for (const body of [
                    monday,
                    null,
                    {},
                    [monday, monday],
                    [{...monday, extra: true}],
                    [{...monday, tags: [' ']}],
                    [{...monday, startTime: '24:00'}],
                    [{...monday, dayOfWeek: 'BAD'}],
                    [{...monday, tags: [1]}],
                ]) {
                    database.queries.length = 0;
                    assert.equal((await handler(event(body))).statusCode, 400);
                    assert.equal(
                        database.queries.some(({sql}) => sql === 'begin'),
                        false,
                    );
                }
            },
        );

        await t.test('ownership, authentication, body and ID validation remain enforced', async () => {
            for (const clientId of ['8', '999']) {
                assert.equal((await handler(event([monday], clientId))).statusCode, 404);
            }

            for (const clientId of ['0', '-1', 'abc', '1.5', '']) {
                assert.equal((await handler(event([monday], clientId))).statusCode, 400);
            }

            for (const claims of [{}, {sub: 'linked', token_use: 'id'}]) {
                assert.equal((await handler(event([monday], '7', claims))).statusCode, 401);
            }

            assert.equal((await handler(event([monday], '7', {sub: 'unknown', token_use: 'access'}))).statusCode, 403);
            assert.equal((await handler({...event([]), body: '{bad'})).statusCode, 400);
            assert.equal((await handler({...event([]), body: undefined})).statusCode, 400);
        });

        await t.test(
            'scheduled generation uses per-schedule MAX, restores missed days, and is idempotent',
            async () => {
                await save([monday, tuesday]);
                database.sessions = [];
                assert.deepEqual(await extendWorkoutSessionHorizon({now}), {
                    scheduleCount: 2,
                    insertedCount: 4,
                    horizonDate: '2026-12-19',
                });
                assert.equal((await extendWorkoutSessionHorizon({now})).insertedCount, 0);
                assert.equal(
                    (await extendWorkoutSessionHorizon({now: new Date('2026-12-06T06:00:00Z')})).insertedCount,
                    0,
                );
                assert.equal(
                    (await extendWorkoutSessionHorizon({now: new Date('2026-12-07T06:00:00Z')})).insertedCount,
                    1,
                );
                assert.equal(
                    (await extendWorkoutSessionHorizon({now: new Date('2026-12-20T06:00:00Z')})).insertedCount,
                    3,
                );
                assert.equal(
                    (await extendWorkoutSessionHorizon({now: new Date('2026-12-20T06:00:00Z')})).insertedCount,
                    0,
                );
            },
        );

        await t.test('database inserts suppress duplicates and MAX includes protected statuses', async () => {
            const sample = database.sessions.find((session) => session.scheduleId !== null);
            const generated = {
                workoutScheduleId: sample.scheduleId,
                coachId: sample.coachId,
                clientId: sample.clientId,
                scheduledAt: sample.at,
                status: sample.status,
                tags: sample.tags,
            };
            assert.equal(await workoutSessionRepository.insert(database.db, [generated, generated]), 0);
            const mondayId = database.schedules.find((row) => row[2] === 'MON')[0];
            database.sessions.push({scheduleId: mondayId, at: '2027-12-01 08:30:00', status: 'CANCELLED'});
            const candidates = await workoutSessionRepository.findGenerationCandidates();
            assert.equal(
                candidates.find(({schedule}) => schedule.id === mondayId).latestScheduledAt,
                '2027-12-01 08:30:00',
            );
        });

        await t.test('coach-scoped generation excludes other coaches while cron still generates for all', async () => {
            database.sessions = [];
            database.schedules.push([999, 8, 'FRI', '10:00:00', []]);

            assert.deepEqual(await extendWorkoutSessionHorizon({now, coachId: 42}), {
                scheduleCount: 2,
                insertedCount: 4,
                horizonDate: '2026-12-19',
            });
            assert.ok(database.sessions.every((session) => session.coachId === 42));

            assert.deepEqual(await extendWorkoutSessionHorizon({now, coachId: 123}), {
                scheduleCount: 0,
                insertedCount: 0,
                horizonDate: '2026-12-19',
            });

            assert.deepEqual(await extendWorkoutSessionHorizon({now}), {
                scheduleCount: 3,
                insertedCount: 2,
                horizonDate: '2026-12-19',
            });
            assert.equal(database.sessions.filter((session) => session.coachId === 99).length, 2);
        });
    } finally {
        if (previousLocal === undefined) {
            delete process.env.AWS_SAM_LOCAL;
        } else {
            process.env.AWS_SAM_LOCAL = previousLocal;
        }

        delete globalThis.__scheduleTestDb;
    }
});
