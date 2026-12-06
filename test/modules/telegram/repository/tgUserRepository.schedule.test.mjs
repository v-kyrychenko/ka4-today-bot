import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {loadSourceModule} from '../../../helpers/loadSourceModule.mjs';

test('deprecated Telegram schedule lookups return no results without querying Postgres', async () => {
    const repository = await loadSourceModule('src/modules/telegram/repository/tgUserRepository.ts', [
        {
            name: 'disabled-schedule-database',
            setup(context) {
                context.onResolve({filter: /postgresDb\.js$/}, () => ({path: 'db', namespace: 'schedule-test'}));
                context.onLoad({filter: /.*/, namespace: 'schedule-test'}, () => ({
                    contents: 'export function getPostgresDb() { throw new Error("Unexpected database access"); }',
                    loader: 'js',
                }));
            },
        },
    ]);

    assert.deepEqual(await repository.getUsersScheduledForDay('MON'), []);
    assert.deepEqual(await repository.getUsersScheduledForDay(), []);
    assert.equal(await repository.getUserScheduledForDay(7, 'MON'), null);
    assert.equal(await repository.getUserScheduledForDay(7), null);
});
