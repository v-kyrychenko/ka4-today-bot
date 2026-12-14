import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {loadSourceModule} from '../../../helpers/loadSourceModule.mjs';

const plugin = {
    name: 'daily-workout-replies',
    setup(context) {
        context.onResolve({filter: /dailyWorkoutRepository\.js$/}, () => ({path: 'repository', namespace: 'daily'}));
        context.onResolve({filter: /promptReplyService\.js$/}, () => ({path: 'prompt', namespace: 'daily'}));
        context.onResolve({filter: /telegramMessagingService\.js$/}, () => ({path: 'messaging', namespace: 'daily'}));
        context.onLoad({filter: /.*/, namespace: 'daily'}, ({path}) => ({
            contents: {
                repository: `export const dailyWorkoutRepository = {async findForChat(...args) {
                    globalThis.__dailyReply.lookups.push(args); return globalThis.__dailyReply.sessions;
                }};`,
                prompt: `export const promptReplyService = {async fetchOpenAiReply(request) {
                    globalThis.__dailyReply.prompts.push(request); return 'Workout reply';
                }};`,
                messaging: `export const telegramMessagingService = {async sendMessage(context, reply, keyboard) {
                    globalThis.__dailyReply.messages.push({chatId: context.chatId, reply, keyboard});
                }};`,
            }[path],
            loader: 'js',
        }));
    },
};

test('cron consumer sends current workout greetings with a button for the next session', async (t) => {
    const {DailyGreetingRoute} = await loadSourceModule('src/modules/telegram/routes/DailyGreetingRoute.ts', [plugin]);
    const now = new Date('2026-12-14T07:00:00Z');
    t.mock.timers.enable({apis: ['Date'], now});
    const context = (routeInput = {workoutSessionIds: [7, 8, 9]}) => ({chatId: 303, user: {lang: 'uk'}, routeInput});
    const reset = (sessions) => {
        globalThis.__dailyReply = {sessions, lookups: [], prompts: [], messages: []};
        return globalThis.__dailyReply;
    };

    try {
        await t.test('daily greeting validates its own route input', async () => {
            const state = reset([]);
            for (const workoutSessionIds of [undefined, [], [0], [-1], ['7'], [1.5], [Number.MAX_SAFE_INTEGER + 1]]) {
                await assert.rejects(new DailyGreetingRoute().execute(context({workoutSessionIds})), /workoutSessionIds/);
            }
            assert.deepEqual(state.lookups, []);
        });
        await t.test('greeting fetches by chat and IDs and combines current distinct tags', async () => {
            const state = reset([
                {id: 7, tags: ['updated'], scheduledAt: '2026-12-14 08:00:00', status: 'PLANNED'},
                {id: 8, tags: ['strength'], scheduledAt: '2026-12-14 10:00:00', status: 'NEW'},
                {id: 9, tags: ['strength', 'legs'], scheduledAt: '2026-12-14 12:00:00', status: 'PLANNED'},
            ]);
            await new DailyGreetingRoute().execute(context());
            assert.deepEqual(state.lookups, [[303, [7, 8, 9], now]]);
            assert.deepEqual(state.prompts, [{
                lang: 'uk', promptRef: 'daily_workout', variables: {tags: ['updated', 'strength', 'legs']},
            }]);
            assert.deepEqual(state.messages, [{
                chatId: 303, reply: 'Workout reply',
                keyboard: {inline_keyboard: [[{text: 'Відкрити тренування', callback_data: 'daily_workout:8'}]]},
            }]);
        });
        await t.test('stale or foreign IDs return no sessions and skip the greeting', async () => {
            const state = reset([]);
            await new DailyGreetingRoute().execute(context());
            assert.deepEqual(state.prompts, []);
            assert.deepEqual(state.messages, []);
        });
        await t.test('greeting accepts empty tags and has no button when all sessions are past', async () => {
            const state = reset([{id: 9, tags: [], scheduledAt: '2026-12-14 08:00:00'}]);
            await new DailyGreetingRoute().execute(context());
            assert.deepEqual(state.lookups, [[303, [7, 8, 9], now]]);
            assert.deepEqual(state.prompts[0], {
                lang: 'uk', promptRef: 'daily_workout', variables: {tags: []},
            });
            assert.deepEqual(state.messages, [{chatId: 303, reply: 'Workout reply', keyboard: undefined}]);
        });
    } finally {
        delete globalThis.__dailyReply;
    }
});
