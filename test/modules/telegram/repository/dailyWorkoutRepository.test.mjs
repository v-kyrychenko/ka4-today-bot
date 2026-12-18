import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {drizzle} from 'drizzle-orm/node-postgres';
import {loadSourceModule} from '../../../helpers/loadSourceModule.mjs';

test('daily workouts query current sessions with recipient ownership and local calendar boundaries', async () => {
    const queries = [];
    let rows = [['303', '7'], ['303', '8'], ['404', '9']];
    globalThis.__dailyWorkoutDb = drizzle({
        async query(config, params) {
            queries.push({sql: config.text, params});
            return {rows};
        },
    });
    const plugin = {
        name: 'daily-workout-db',
        setup(context) {
            context.onResolve({filter: /postgresDb\.js$/}, () => ({path: 'db', namespace: 'daily-db'}));
            context.onLoad({filter: /.*/, namespace: 'daily-db'}, () => ({
                contents: 'export const getPostgresDb = () => globalThis.__dailyWorkoutDb;',
                loader: 'js',
            }));
        },
    };

    try {
        const {dailyWorkoutRepository: repository} = await loadSourceModule(
            'src/modules/telegram/repository/dailyWorkoutRepository.ts', [plugin],
        );
        const now = new Date('2026-03-28T22:30:00Z');
        assert.deepEqual(await repository.findRecipients(now), [
            {chatId: 303, workoutSessionIds: [7, 8]},
            {chatId: 404, workoutSessionIds: [9]},
        ]);
        assert.deepEqual(queries[0].params, ['2026-03-29', '2026-03-30', 'NEW', 'PLANNED', 'ACTIVE', 'ONLINE', true]);
        assert.match(queries[0].sql, /"scheduled_at" >= \$1/);
        assert.match(queries[0].sql, /"scheduled_at" < \$2/);
        assert.match(queries[0].sql, /"status" in \(\$3, \$4\)/);
        assert.match(queries[0].sql, /"client"\."status" in \(\$5, \$6\)/);
        assert.match(queries[0].sql, /"tg_user"\."is_active" = \$7/);
        assert.match(queries[0].sql, /inner join "client" on "client"\."id" = "workout_session"\."client_id"/);
        assert.match(queries[0].sql, /inner join "tg_user" on "tg_user"\."client_id" = "client"\."id"/);
        assert.doesNotMatch(queries[0].sql, /join "workout_schedule"/);
        assert.match(queries[0].sql, /order by "workout_session"\."scheduled_at" asc, "workout_session"\."id" asc/);

        rows = [['7', ['chest', 'strength'], '2026-03-29 09:00:00']];
        assert.deepEqual(await repository.findForChat(303, [7, 8], now), [{
            id: 7, tags: ['chest', 'strength'], scheduledAt: '2026-03-29 09:00:00',
        }]);
        assert.deepEqual(queries[1].params, [
            '2026-03-29', '2026-03-30', 'NEW', 'PLANNED', 'ACTIVE', 'ONLINE', true, 303, 7, 8,
        ]);
        assert.match(queries[1].sql, /"client"\."status" in \(\$5, \$6\)/);
        assert.match(queries[1].sql, /"tg_user"\."chat_id" = \$8/);
        assert.match(queries[1].sql, /"workout_session"\."id" in \(\$9, \$10\)/);

        await repository.findForChat(303, undefined, new Date('2026-12-31T22:30:00Z'));
        assert.deepEqual(queries[2].params, ['2027-01-01', '2027-01-02', 'NEW', 'PLANNED', 'ACTIVE', 'ONLINE', true, 303]);
        assert.deepEqual(await repository.findForChat(303, [], now), []);
        assert.equal(queries.length, 3);
        rows = [];
        assert.deepEqual(await repository.findForChat(303, [99], now), []);

        rows = [[
            '2026-03-29 09:00:00', 'PLANNED', 'Warm up before starting',
            '101', '7', '42', 1, 3, 8, '45.5', 'Slow down',
            {uk: 'Жим', en: 'Press'}, {en: ['Lower slowly']}, ['press.jpg'], null,
        ]];
        const plan = await repository.findPlanForChat(303, 'uk', 7, now);
        assert.deepEqual(plan, {
            scheduledAt: '2026-03-29 09:00:00', status: 'PLANNED', coachNotes: 'Warm up before starting',
            exercises: [{
                id: 42, position: 1, sets: 3, reps: 8, weight: 45.5, coachNotes: 'Slow down',
                name: 'Жим', instructions: ['Lower slowly'],
                images: ['press.jpg'], videoUrl: null,
            }],
        });
        const selected = queries.at(-1);
        assert.deepEqual(selected.params, ['2026-03-29', '2026-03-30', 'NEW', 'PLANNED', 'ACTIVE', 'ONLINE',
            true, 303, 7, 1, 'PLANNED']);
        assert.match(selected.sql, /"workout_session"\."coach_id" = "client"\."coach_id"/);
        assert.match(selected.sql, /"coach_exercise"\."coach_id" = "daily_workout"\."coach_id"/);
        assert.match(selected.sql, /order by "planned_exercise"\."position" asc/);
        const [planRow] = rows;
        const sessionAndExercise = planRow.slice(0, -4);
        rows = [[...sessionAndExercise, {en: 'Press', uk: 'Жим'}, {en: ['Lower slowly']}, [42], null]];
        const withoutImages = await repository.findPlanForChat(303, 'uk', 7, now);
        assert.deepEqual(withoutImages.exercises[0].images, []);
        assert.equal(withoutImages.exercises[0].name, 'Жим');

        rows = [[...sessionAndExercise, {en: 42}, {en: ['Lower slowly']}, [], null]];
        await assert.rejects(repository.findPlanForChat(303, 'uk', 7, now), {name: 'ZodError'});

        rows = [];
        assert.equal(await repository.findPlanForChat(404, 'uk', undefined, now), undefined);
        assert.ok(queries.at(-1).params.includes('2026-03-29 00:30:00.000'));
    } finally {
        delete globalThis.__dailyWorkoutDb;
    }
});
