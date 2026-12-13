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

        rows = [['7', ['chest', 'strength']]];
        assert.deepEqual(await repository.findForChat(303, [7, 8], now), [{id: 7, tags: ['chest', 'strength']}]);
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
    } finally {
        delete globalThis.__dailyWorkoutDb;
    }
});
