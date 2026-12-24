import assert from 'node:assert/strict';
import {test} from 'node:test';
import {loadSourceModule} from '../../../../helpers/loadSourceModule.mjs';

test('food logging checks ownership, previews approximate data and saves only on the matching confirmation', async (t) => {
    const calls = [];
    const user = {chatId: 42, clientId: 7, lang: 'uk'};
    const state = {id: 12, data: {clientId: 7}};
    let eligible = true;
    let estimate = {description: 'Рис і курка, приблизно 250 г', calories: 500, protein: 35, fat: 15, carbohydrates: 55};
    globalThis.__food = {
        repository: {
            async isEligible(...args) {calls.push(['eligible', ...args]); return eligible;},
            async confirm(...args) {calls.push(['confirm', ...args]); return true;},
            async discardDraft(id) {calls.push(['discard', id]);},
        },
        conversations: {
            async updateConversation(input) {calls.push(['draft', input]); return {...state, ...input};},
        },
        async analyze(_photos, _lang, comment) {calls.push(['analysis', comment]); return estimate;},
    };
    t.after(() => {delete globalThis.__food;});
    const mocks = {
        foodLogRepository: 'export const foodLogRepository = globalThis.__food.repository;',
        tgConversationStateRepository: 'export const tgConversationStateRepository = globalThis.__food.conversations;',
        foodAnalysis: 'export const analyzeFood = globalThis.__food.analyze; export class FoodAnalysisError extends Error {}',
        constants: "export const APP_TIMEZONE = 'Europe/Kyiv'; export const DEFAULT_LANG = 'uk';",
    };
    const plugin = {
        name: 'food-conversation',
        setup(build) {
            build.onResolve({filter: /(?:foodLogRepository|tgConversationStateRepository|foodAnalysis|app\/config\/constants)\.js$/},
                ({path}) => ({path: path.split('/').at(-1).replace('.js', ''), namespace: 'food-test'}));
            build.onLoad({filter: /.*/, namespace: 'food-test'}, ({path}) => ({contents: mocks[path], loader: 'js'}));
        },
    };
    const {foodLoggingConversation: conversation} = await loadSourceModule(
        'src/modules/telegram/features/foodLogging/foodLoggingConversation.ts', [plugin],
    );
    const input = {user, state, photo: [{file_id: 'photo', width: 10, height: 10}], messageId: 32, date: 1774737000};
    assert.equal((await conversation.onStart({...user, clientId: null})).outcome, 'aborted');
    assert.equal((await conversation.onStart(user)).outcome, 'started');
    eligible = false;
    await conversation.steps.WAITING_PHOTO.onPhoto(input);
    assert.ok(!calls.some(([kind]) => kind === 'analysis'));
    eligible = true;
    estimate = null;
    await conversation.steps.WAITING_PHOTO.onPhoto(input);
    assert.ok(!calls.some(([kind]) => kind === 'draft'));
    estimate = {description: 'Рис і курка, приблизно 250 г', calories: 500, protein: 35, fat: 15, carbohydrates: 55};
    const caption = "  150 г курки, соус {calories}  ";
    const preview = await conversation.steps.WAITING_PHOTO.onPhoto({...input, caption});
    assert.deepEqual(calls.filter(([kind]) => kind === 'analysis').at(-1), ['analysis', caption]);
    assert.ok(preview.text.includes(caption));
    assert.match(preview.text, /500 ккал/);
    assert.match(preview.text, /приблизні/);
    assert.equal(preview.sensitive, true);
    assert.match(preview.replyMarkup.inline_keyboard[0][0].callback_data, /:12$/);
    assert.ok(!calls.some(([kind]) => kind === 'confirm'));
    const draft = calls.find(([kind]) => kind === 'draft')[1];
    assert.equal(draft.data.clientId, 7);
    assert.equal(draft.data.messageId, 32);
    assert.equal(draft.data.comment, caption);
    assert.equal(Object.hasOwn(draft.data, 'photo'), false);
    await conversation.steps.WAITING_CONFIRMATION.onCallback({user, state, callbackData: 'FOOD:CONFIRM:11'});
    assert.ok(!calls.some(([kind]) => kind === 'confirm'));
    const saved = await conversation.steps.WAITING_CONFIRMATION.onCallback({user, state, callbackData: 'FOOD:CONFIRM:12'});
    assert.equal(saved.removeReplyMarkup, true);
    assert.deepEqual(calls.at(-1), ['confirm', 42, 7, 12]);
    await conversation.onCancel(state);
    assert.deepEqual(calls.at(-1), ['discard', 12]);
});
