import assert from 'node:assert/strict';
import {test} from 'node:test';
import {loadSourceModule} from '../../../helpers/loadSourceModule.mjs';

test('deprecated workout logging commands are silent and preserve active conversations', async () => {
    const {WorkoutLoggingRoute} = await loadSourceModule('src/modules/telegram/routes/WorkoutLoggingRoute.ts');
    const route = new WorkoutLoggingRoute();

    assert.equal(route.canHandle('/log_workout'), true);
    assert.equal(route.canHandle('/end_workout'), true);
    assert.equal(route.canHandle('/daily_workout'), false);
    assert.equal(route.canHandle('bench press 4x10'), false);
    assert.equal(route.activeConversationPolicy, 'preserve');
    assert.equal(route.shouldSendProcessingNotice(), false);
    assert.equal(await route.execute(), undefined);
});
