import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {loadSourceModule} from '../../../helpers/loadSourceModule.mjs';

test('daily workout reads the selected session again and chooses the matching prompt or plan', async (t) => {
    const calls = [];
    const state = {plan: {status: 'NEW'}};
    const plugin = {
        name: 'daily-workout-use-case',
        setup(context) {
            context.onResolve({filter: /dailyWorkoutRepository\.js$/}, () => ({path: 'repo', namespace: 'workout'}));
            context.onResolve({filter: /dailyWorkoutDelivery\.js$/}, () => ({path: 'delivery', namespace: 'workout'}));
            context.onResolve({filter: /promptReplyService\.js$/}, () => ({path: 'prompt', namespace: 'workout'}));
            context.onLoad({filter: /.*/, namespace: 'workout'}, ({path}) => ({
                contents: {
                    repo: 'export const dailyWorkoutRepository = globalThis.__workoutUseCase.repo;',
                    delivery: 'export const dailyWorkoutDelivery = globalThis.__workoutUseCase.delivery;',
                    prompt: 'export const promptReplyService = globalThis.__workoutUseCase.prompt;',
                }[path],
                loader: 'js',
            }));
        },
    };
    globalThis.__workoutUseCase = {
        repo: {async findPlanForChat(...args) {calls.push(['read', ...args]); return state.plan;}},
        delivery: {
            async sendPlan(...args) {calls.push(['plan', ...args]);},
            async sendText(...args) {calls.push(['text', ...args]);},
        },
        prompt: {async fetchOpenAiReply(...args) {calls.push(['prompt', ...args]); return 'prompt reply';}},
    };
    t.after(() => {delete globalThis.__workoutUseCase;});
    const {DailyWorkoutRoute} = await loadSourceModule('src/modules/telegram/routes/DailyWorkoutRoute.ts', [plugin]);
    const route = new DailyWorkoutRoute();
    const context = {
        chatId: 303,
        user: {lang: 'uk'},
        message: {chat: {id: 303, type: 'private'}, from: {id: 303}},
    };

    assert.equal(route.canHandle('/daily_workout'), true);
    assert.equal(route.shouldSendProcessingNotice(), false);
    await route.execute(context, 9);
    assert.deepEqual(calls.splice(0), [
        ['read', 303, 'uk', 9], ['prompt', {lang: 'uk', promptRef: 'no_plan_for_training'}],
        ['text', 303, 'prompt reply'],
    ]);

    state.plan = {status: 'PLANNED', exercises: [{id: 1}]};
    await route.execute(context, 9);
    assert.deepEqual(calls.splice(0), [['read', 303, 'uk', 9], ['plan', 303, 'uk', state.plan]]);

    state.plan = undefined;
    await route.execute(context);
    assert.deepEqual(calls.splice(0), [
        ['read', 303, 'uk', undefined], ['prompt', {lang: 'uk', promptRef: 'no_training_for_today'}],
        ['text', 303, 'prompt reply'],
    ]);

    await route.execute({...context, message: {...context.message, chat: {id: 303, type: 'group'}}}, 9);
    await route.execute({...context, message: {...context.message, from: {id: 304}}});
    await route.execute({...context, message: {...context.message, from: undefined}});
    await route.execute({...context, chatId: 304}, 9);
    assert.deepEqual(calls, []);

    // A callback's message is authored by the bot; its sender is the user who pressed the button.
    await route.execute({...context, message: {...context.message, from: {id: 999, is_bot: true}}}, 9, 303);
    assert.deepEqual(calls.splice(0), [
        ['read', 303, 'uk', 9], ['prompt', {lang: 'uk', promptRef: 'no_training_for_today'}],
        ['text', 303, 'prompt reply'],
    ]);
});
