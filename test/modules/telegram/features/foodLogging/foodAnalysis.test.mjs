import assert from 'node:assert/strict';
import {test} from 'node:test';
import {loadSourceModule} from '../../../../helpers/loadSourceModule.mjs';

test('food photo analysis selects a bounded image, sends an in-memory data URL and validates structured output', async (t) => {
    const calls = [];
    const estimate = {description: 'Food', calories: 100, protein: 5, fat: 2, carbohydrates: 15};
    let reply = JSON.stringify({recognized: true, ...estimate});
    globalThis.__foodAnalysis = {
        telegram: {async downloadPhoto(id) {calls.push(['download', id]); return Buffer.from([255, 216, 255]);}},
        prompt: {async fetchOpenAiReply(input) {calls.push(['prompt', input]); return reply;}},
    };
    t.after(() => {delete globalThis.__foodAnalysis;});
    const plugin = {
        name: 'food-analysis',
        setup(build) {
            build.onResolve({filter: /telegramClient\.js$/}, () => ({path: 'telegram', namespace: 'food-analysis'}));
            build.onResolve({filter: /promptReplyService\.js$/}, () => ({path: 'prompt', namespace: 'food-analysis'}));
            build.onLoad({filter: /.*/, namespace: 'food-analysis'}, ({path}) => ({
                contents: path === 'telegram'
                    ? 'export const telegramClient = globalThis.__foodAnalysis.telegram; export const MAX_TELEGRAM_PHOTO_BYTES = 5242880;'
                    : 'export const promptReplyService = globalThis.__foodAnalysis.prompt;',
                loader: 'js',
            }));
        },
    };
    const {analyzeFood} = await loadSourceModule('src/modules/telegram/features/foodLogging/foodAnalysis.ts', [plugin]);
    const photos = [
        {file_id: 'small', width: 100, height: 100, file_size: 400},
        {file_id: 'large', width: 1000, height: 1000, file_size: 2000},
        {file_id: 'oversize', width: 2000, height: 2000, file_size: 6000000},
    ];
    const comment = '150 g chicken, without sauce';
    assert.deepEqual(await analyzeFood(photos, 'uk', comment), estimate);
    assert.deepEqual(calls[0], ['download', 'large']);
    assert.deepEqual(calls[1], ['prompt', {
        promptRef: 'food_photo_parser', lang: 'uk', imageDataUrl: 'data:image/jpeg;base64,/9j/',
        variables: {FOOD_COMMENT: JSON.stringify(comment)},
    }]);
    reply = JSON.stringify({recognized: false, description: '', calories: 0, protein: 0, fat: 0, carbohydrates: 0});
    assert.equal(await analyzeFood(photos, 'uk'), null);
    assert.deepEqual(calls.at(-1)[1].variables, {FOOD_COMMENT: 'null'});
    reply = JSON.stringify({recognized: true, ...estimate, calories: -1});
    await assert.rejects(analyzeFood(photos, 'uk'), {message: 'Food photo analysis failed: response'});
    reply = 'invalid JSON';
    await assert.rejects(analyzeFood(photos, 'uk'), {message: 'Food photo analysis failed: response'});
    assert.equal(await analyzeFood([photos[2]], 'uk'), null);
});
