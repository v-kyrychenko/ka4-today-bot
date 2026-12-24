import assert from 'node:assert/strict';
import {test} from 'node:test';
import {drizzle} from 'drizzle-orm/node-postgres';
import {loadSourceModule} from '../../../helpers/loadSourceModule.mjs';

test('confirmation checks locked draft and client linkage before inserting, then completes the state', async (t) => {
    const calls = [];
    const draft = {
        clientId: 7, messageId: 111, loggedAt: '2026-12-23 12:00:00',
        description: 'Food', calories: 500, protein: 35, fat: 15, carbohydrates: 55,
        comment: '  No oil, 150 g chicken  ',
    };
    let state = [4, 42, 'FOOD_LOGGING', 'WAITING_CONFIRMATION', draft, null, true,
        new Date(Date.now() + 60_000).toISOString(), new Date().toISOString(), new Date().toISOString()];
    let linked = true;
    globalThis.__foodDb = drizzle({
        async query(config, params) {
            const sql = typeof config === 'string' ? config : config.text;
            calls.push({sql, params});
            if (sql.includes('from "tg_conversation_state"')) return {rows: state ? [state] : []};
            if (sql.includes('from "client"')) return {rows: linked ? [[7]] : []};
            if (sql.startsWith('update "tg_conversation_state"')) state = null;
            return {rows: []};
        },
    });
    t.after(() => {delete globalThis.__foodDb;});
    const plugin = {
        name: 'food-db',
        setup(build) {
            build.onResolve({filter: /postgresDb\.js$/}, () => ({path: 'db', namespace: 'food-db'}));
            build.onLoad({filter: /.*/, namespace: 'food-db'}, () => ({
                contents: 'export const getPostgresDb = () => globalThis.__foodDb;',
                loader: 'js',
            }));
        },
    };
    const {foodLogRepository: repository} = await loadSourceModule(
        'src/modules/telegram/repository/foodLogRepository.ts', [plugin],
    );
    assert.equal(await repository.confirm(42, 8, 4), false);
    assert.ok(!calls.some(({sql}) => sql.startsWith('insert')));
    linked = false;
    assert.equal(await repository.confirm(42, 7, 4), false);
    assert.ok(!calls.some(({sql}) => sql.startsWith('insert')));
    linked = true;
    calls.length = 0;
    assert.equal(await repository.confirm(42, 7, 4), true);
    assert.match(calls.find(({sql}) => sql.includes('from "tg_conversation_state"')).sql, /for update/);
    const access = calls.find(({sql}) => sql.includes('from "client"'));
    assert.ok(access.params.includes(42) && access.params.includes(7));
    assert.match(access.sql, /for update/);
    const insert = calls.find(({sql}) => sql.startsWith('insert'));
    assert.match(insert.sql, /insert into "food_log" \([^)]*"key"\) values/);
    assert.match(insert.sql, /on conflict \("key"\) do nothing/);
    assert.ok(insert.params.includes('telegram:42:111'));
    assert.ok(insert.params.includes(draft.comment));
    assert.match(insert.sql, /"comment"/);
    assert.ok(calls.find(({sql}) => sql.startsWith('update "tg_conversation_state"')));
    calls.length = 0;
    assert.equal(await repository.confirm(42, 7, 4), false);
    assert.ok(!calls.some(({sql}) => sql.startsWith('insert')));
});
