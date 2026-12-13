import {strict as assert} from 'node:assert';
import {rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {test} from 'node:test';
import {pathToFileURL} from 'node:url';
import {build} from 'esbuild';

test('daily cron queues daily greeting with scheduled job FIFO metadata', async () => {
    const mocks = {
        scheduledUsers: [{chatId: 303, workoutSessionIds: [7, 8]}],
        queued: [],
        repositoryCalls: 0,
        logs: [],
    };
    const {handler} = await loadHandler(mocks);

    await handler();

    assert.equal(mocks.repositoryCalls, 1);
    assert.equal(mocks.queued.length, 1);

    const [message] = mocks.queued;
    assert.equal(message.metadata.MessageGroupId, '303');
    assert.match(message.metadata.MessageDeduplicationId, /^daily-message-303-\d{4}-\d{2}-\d{2}$/);

    assert.equal(message.payload.request.message.text, '/daily_greeting');
    assert.deepEqual(message.payload.context, {workoutSessionIds: [7, 8]});
    assert.equal(message.payload.request.message.workoutSessionIds, undefined);
    assert.equal(message.payload.request.message.tags, undefined);
    assert.equal(message.payload.request.message.promptRef, undefined);
    assert.equal(message.payload.request.message.chat.id, 303);
});

async function loadHandler(mocks) {
    globalThis.__cronDailyMessageMocks = mocks;

    const outfile = path.join(tmpdir(), `cron-daily-message-${process.pid}-${Date.now()}.mjs`);

    await build({
        bundle: true,
        entryPoints: ['src/modules/telegram/handlers/cronDailyMessage.ts'],
        format: 'esm',
        logLevel: 'silent',
        outfile,
        platform: 'node',
        plugins: [cronDailyMessageMocks],
    });

    try {
        return await import(`${pathToFileURL(outfile).href}?cache=${Date.now()}`);
    } finally {
        await rm(outfile, {force: true});
    }
}

const cronDailyMessageMocks = {
    name: 'cron-daily-message-mocks',
    setup(buildContext) {
        mockModule(buildContext, /telegramQueueSender\.js$/, [
            'export async function sendTelegramQueueRequest(payload, metadata) {',
            '    globalThis.__cronDailyMessageMocks.queued.push({payload, metadata});',
            '}',
        ]);
        mockModule(buildContext, /withAppInitialization\.js$/, [
            'export function withAppInitialization(handler) { return handler; }',
        ]);
        mockModule(buildContext, /app\/config\/env\.js$/, ['export const MAIN_MESSAGE_QUEUE_URL = "queue-url";']);
        mockModule(buildContext, /^#app\/shared\/logging\/index\.js$/, [
            'export function log(...args) { globalThis.__cronDailyMessageMocks.logs.push(args); }',
            'export function logError(...args) { globalThis.__cronDailyMessageMocks.logs.push(args); }',
        ]);
        mockModule(buildContext, /dailyWorkoutRepository\.js$/, [
            'export const dailyWorkoutRepository = {',
            '    async findRecipients() {',
            '        globalThis.__cronDailyMessageMocks.repositoryCalls += 1;',
            '        return globalThis.__cronDailyMessageMocks.scheduledUsers;',
            '    },',
            '};',
        ]);
        mockModule(buildContext, /routes\/constants\.js$/, ['export const DAILY_GREETING_ROUTE = "/daily_greeting";']);
    },
};

function mockModule(buildContext, filter, contents) {
    const namespace = `mock-${String(filter)}`;
    buildContext.onResolve({filter}, () => ({namespace, path: 'mock'}));
    buildContext.onLoad({filter: /^mock$/, namespace}, () => ({contents: contents.join('\n'), loader: 'js'}));
}
