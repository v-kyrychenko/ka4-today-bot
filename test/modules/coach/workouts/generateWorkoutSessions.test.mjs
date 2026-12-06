import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {loadSourceModule} from '../../../helpers/loadSourceModule.mjs';

const {createGenerationWindow, generateWorkoutSessions} = await loadSourceModule(
    'src/modules/coach/workouts/application/generateWorkoutSessions.ts',
);
const schedule = {id: 1, clientId: 7, dayOfWeek: 'MON', startTime: '08:30', tags: ['preset', 'custom']};
const generate = (now, horizon = 14, overrides = {}) =>
    generateWorkoutSessions({
        schedule,
        coachId: 42,
        window: createGenerationWindow(new Date(now), horizon),
        ...overrides,
    });

test('initial generation copies recurrence ownership, local start, tags and NEW status', () => {
    const sessions = generate('2026-12-05T06:00:00Z');
    assert.deepEqual(
        sessions.map((session) => session.scheduledAt),
        ['2026-12-07 08:30:00', '2026-12-14 08:30:00'],
    );
    assert.deepEqual(sessions[0], {
        workoutScheduleId: 1,
        clientId: 7,
        coachId: 42,
        scheduledAt: '2026-12-07 08:30:00',
        status: 'NEW',
        tags: ['preset', 'custom'],
    });
    assert.notEqual(sessions[0].tags, schedule.tags);
});

test('normal daily extension generates only occurrences after the last linked session', () => {
    const monday = generate('2026-12-07T06:00:00Z');
    const latestScheduledAt = monday.at(-1).scheduledAt;
    assert.equal(generate('2026-12-08T06:00:00Z', 14, {latestScheduledAt}).length, 0);
    assert.deepEqual(
        generate('2026-12-14T06:00:00Z', 14, {latestScheduledAt})
            .map((session) => session.scheduledAt),
        ['2026-12-28 08:30:00'],
    );
    assert.equal(generate('2026-12-07T06:00:00Z', 14, {latestScheduledAt}).length, 0);
});

test('shared weekday codes map every Temporal weekday correctly, including Sunday', () => {
    const datesByWeekday = {
        SAT: '2026-12-05',
        SUN: '2026-12-06',
        MON: '2026-12-07',
        TUE: '2026-12-08',
        WED: '2026-12-09',
        THU: '2026-12-10',
        FRI: '2026-12-11',
    };

    for (const [dayOfWeek, date] of Object.entries(datesByWeekday)) {
        const sessions = generate('2026-12-05T06:00:00Z', 6, {schedule: {...schedule, dayOfWeek}});
        assert.deepEqual(
            sessions.map((session) => session.scheduledAt),
            [`${date} 08:30:00`],
        );
    }
});

test('missed executions restore the horizon without historical backfill or repairing internal gaps', () => {
    const sessions = generate('2026-12-20T06:00:00Z', 14, {latestScheduledAt: '2026-12-07 08:30:00'});
    assert.deepEqual(
        sessions.map((session) => session.scheduledAt),
        ['2026-12-21 08:30:00', '2026-12-28 08:30:00'],
    );
    assert.deepEqual(generate('2026-12-05T06:00:00Z', 14, {latestScheduledAt: '2026-12-14 08:30:00'}), []);
});

test('the horizon includes the final local date and excludes elapsed and exactly-current starts', () => {
    assert.equal(generate('2026-12-07T06:30:00Z').length, 2);
    assert.equal(generate('2026-12-07T06:29:59.999Z').length, 3);
    assert.deepEqual(
        generate('2026-12-05T06:00:00Z', 2)
            .map((session) => session.scheduledAt),
        ['2026-12-07 08:30:00'],
    );
    assert.deepEqual(generate('2026-12-05T06:00:00Z', 1), []);
});

test('Kyiv calendar boundaries are independent of the process timezone', () => {
    assert.deepEqual(createGenerationWindow(new Date('2026-12-31T22:05:00Z'), 14), {
        now: '2027-01-01 00:05:00.000',
        lastDate: '2027-01-15',
    });
    assert.deepEqual(createGenerationWindow(new Date('2028-02-28T22:00:00Z'), 1), {
        now: '2028-02-29 00:00:00.000',
        lastDate: '2028-03-01',
    });
});

test('calendar arithmetic preserves local clock times across both daylight saving transitions', () => {
    for (const now of ['2026-03-27T06:00:00Z', '2026-10-23T05:00:00Z']) {
        const sessions = generate(now, 14, {schedule: {...schedule, dayOfWeek: 'SUN', startTime: '03:30'}});
        assert.equal(sessions.length, 2);
        assert.ok(sessions.every((session) => session.scheduledAt.endsWith(' 03:30:00')));
    }
});

test('environment horizon defaults to 14 and rejects non-positive or fractional values', async () => {
    const {workoutGenerationEnvironmentSchema: schema} = await loadSourceModule(
        'src/app/config/workoutGenerationEnv.ts',
    );
    assert.equal(schema.parse({}).WORKOUT_GENERATION_HORIZON_DAYS, 14);
    assert.equal(schema.parse({WORKOUT_GENERATION_HORIZON_DAYS: '21'}).WORKOUT_GENERATION_HORIZON_DAYS, 21);

    for (const horizon of ['', '0', '-1', '2.5', 'NaN', 'Infinity']) {
        assert.equal(schema.safeParse({WORKOUT_GENERATION_HORIZON_DAYS: horizon}).success, false);
    }
});
