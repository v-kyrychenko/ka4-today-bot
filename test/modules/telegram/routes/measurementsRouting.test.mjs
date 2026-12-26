import {strict as assert} from 'node:assert';
import {rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {test} from 'node:test';
import {pathToFileURL} from 'node:url';
import {build} from 'esbuild';

const chatId = 42;
const user = {chatId, clientId: 777, lang: 'en'};
const ActiveConversationPolicy = Object.freeze({Preserve: 'preserve', Preempt: 'preempt'});

test('/measurements route starts the body measurements conversation', async () => {
    const calls = [];
    const {MeasurementsRoute} = await loadModule('src/modules/telegram/routes/MeasurementsRoute.ts', {
        conversationEngine: {
            async start(input) {
                calls.push(['start', input.user.chatId, input.type]);

                return {text: 'initial'};
            },
        },
        messagingService: createMessagingService(calls),
    });

    const route = new MeasurementsRoute();
    assert.equal(route.canHandle('/measurements'), true);
    assert.equal(route.activeConversationPolicy, ActiveConversationPolicy.Preempt);

    await route.execute({chatId, text: '/measurements', user, message: {}});

    assert.deepEqual(calls, [
        ['start', chatId, 'BODY_MEASUREMENTS'],
        ['send', chatId, 'initial', undefined],
    ]);
});

test('/log_food starts only for the owner of a private chat', async () => {
    const calls = [];
    const {FoodLoggingRoute} = await loadModule('src/modules/telegram/routes/FoodLoggingRoute.ts', {
        conversationEngine: {
            async start(input) {
                calls.push(['start', input.user.chatId, input.type]);
                return {text: 'initial'};
            },
            async preemptActiveConversation(id) {
                calls.push(['preemptActiveConversation', id]);
            },
        },
        messagingService: createMessagingService(calls),
    });
    const route = new FoodLoggingRoute();
    const message = messageRequest('/log_food').message;
    message.chat.type = 'private';
    await route.execute({chatId, user, message});
    assert.deepEqual(calls.splice(0), [
        ['preemptActiveConversation', chatId], ['start', chatId, 'FOOD_LOGGING'], ['send', chatId, 'initial', undefined],
    ]);

    message.from.id = chatId + 1;
    await route.execute({chatId, user, message});
    message.from.id = chatId;
    message.chat.type = 'group';
    await route.execute({chatId, user, message});
    assert.deepEqual(calls, []);
});

test('active conversation receives next text before normal routes', async () => {
    const calls = [];
    const processor = await loadRoutesProcessor({
        calls,
        textResponse: {text: 'conversation reply'},
        routeRegistry: [],
    });

    await processor.routesProcessor.execute(messageRequest('next measurements'));

    assert.deepEqual(calls, [
        ['getOrCreateUser', chatId],
        ['handleText', chatId, 'next measurements'],
        ['send', chatId, 'conversation reply', undefined],
    ]);
});

test('a conversation response with media sends the media group before the text message', async () => {
    const calls = [];
    const processor = await loadRoutesProcessor({
        calls,
        textResponse: {text: 'confirm', media: ['https://img/1', 'https://img/2']},
        routeRegistry: [],
    });

    await processor.routesProcessor.execute(messageRequest('next measurements'));

    assert.deepEqual(calls, [
        ['getOrCreateUser', chatId],
        ['handleText', chatId, 'next measurements'],
        ['sendWithMedia', chatId, ['https://img/1', 'https://img/2']],
        ['send', chatId, 'confirm', undefined],
    ]);
});

test('a conversation response without media never calls sendWithMedia', async () => {
    const calls = [];
    const processor = await loadRoutesProcessor({
        calls,
        textResponse: {text: 'conversation reply'},
        routeRegistry: [],
    });

    await processor.routesProcessor.execute(messageRequest('next measurements'));

    assert.ok(!calls.some((call) => call[0] === 'sendWithMedia'), 'expected sendWithMedia never to be called');
});

test('/cancel and /stop cancel active conversations', async () => {
    for (const command of ['/cancel', '/stop']) {
        const calls = [];
        const processor = await loadRoutesProcessor({
            calls,
            cancelResponse: {text: 'cancelled'},
        });

        await processor.routesProcessor.execute(messageRequest(command));

        assert.deepEqual(calls, [
            ['getOrCreateUser', chatId],
            ['cancel', chatId],
            ['send', chatId, 'cancelled', undefined],
        ]);
    }
});

test('measurement callback reaches the conversation handler', async () => {
    const calls = [];
    const processor = await loadRoutesProcessor({
        calls,
        callbackResponse: {text: 'edit prompt'},
    });

    await processor.routesProcessor.execute(callbackRequest('MEASUREMENTS:EDIT'));

    assert.deepEqual(calls, [
        ['getOrCreateUser', chatId],
        ['answerCallbackQuery', 'callback-id'],
        ['handleCallback', chatId, 'MEASUREMENTS:EDIT', 1001],
        ['send', chatId, 'edit prompt', undefined],
    ]);
});

test('routes processor passes queued workout IDs to the daily route', async () => {
    const calls = [];
    const processor = await loadRoutesProcessor({
        calls,
        route: {
            canHandle: (text) => text === '/daily_greeting',
            shouldSendProcessingNotice: () => false,
            async execute(context) {
                calls.push(['dailyGreeting', context.chatId, context.routeInput]);
                assert.equal(Object.hasOwn(context.message, 'workoutSessionIds'), false);
                assert.equal(Object.hasOwn(context.message, 'promptRef'), false);
            },
        },
    });

    const request = messageRequest('/daily_greeting');
    request.message.promptRef = 'inbound';
    const routeInput = {workoutSessionIds: [7, 8]};
    await processor.routesProcessor.execute(request, routeInput);

    assert.deepEqual(calls, [['getOrCreateUser', chatId], ['dailyGreeting', chatId, routeInput]]);
});

test('a workout button opens only its bound private chat session and leaves conversations alone', async () => {
    const calls = [];
    const processor = await loadRoutesProcessor({calls});
    const request = callbackRequest('daily_workout:42');
    request.callback_query.message.chat.type = 'private';
    request.callback_query.message.from = {id: 999, is_bot: true};
    await processor.routesProcessor.execute(request);
    assert.deepEqual(calls, [
        ['getOrCreateUser', chatId], ['answerCallbackQuery', 'callback-id'], ['dailyWorkout', chatId, 42, chatId],
    ]);

    calls.length = 0;
    request.callback_query.from.id = chatId + 1;
    await processor.routesProcessor.execute(request);
    assert.deepEqual(calls, [['getOrCreateUser', chatId], ['answerCallbackQuery', 'callback-id']]);

    calls.length = 0;
    request.callback_query.from.id = chatId;
    request.callback_query.message.chat.type = 'group';
    await processor.routesProcessor.execute(request);
    assert.deepEqual(calls, [['getOrCreateUser', chatId], ['answerCallbackQuery', 'callback-id']]);
});

test('terminal measurement callback removes old inline buttons', async () => {
    const calls = [];
    const processor = await loadRoutesProcessor({
        calls,
        callbackResponse: {text: 'saved', removeReplyMarkup: true},
    });

    await processor.routesProcessor.execute(callbackRequest('MEASUREMENTS:SAVE'));

    assert.deepEqual(calls, [
        ['getOrCreateUser', chatId],
        ['answerCallbackQuery', 'callback-id'],
        ['handleCallback', chatId, 'MEASUREMENTS:SAVE', 1001],
        ['send', chatId, 'saved', undefined],
        ['removeReplyMarkup', chatId, 1001],
    ]);
});

test('food confirmation requires the owner of the private chat', async () => {
    const calls = [];
    const processor = await loadRoutesProcessor({calls, callbackResponse: {text: 'saved'}});
    const request = callbackRequest('FOOD:CONFIRM:42');
    request.callback_query.message.chat.type = 'private';
    request.callback_query.message.from = {id: 999, is_bot: true};
    await processor.routesProcessor.execute(request);
    assert.deepEqual(calls.splice(0), [
        ['getOrCreateUser', chatId], ['answerCallbackQuery', 'callback-id'],
        ['handleCallback', chatId, 'FOOD:CONFIRM:42', 1001], ['send', chatId, 'saved', undefined],
    ]);

    request.callback_query.from.id = chatId + 1;
    await processor.routesProcessor.execute(request);
    assert.deepEqual(calls.splice(0), [['getOrCreateUser', chatId], ['answerCallbackQuery', 'callback-id']]);
    request.callback_query.from.id = chatId;
    request.callback_query.message.chat.type = 'group';
    await processor.routesProcessor.execute(request);
    assert.deepEqual(calls, [['getOrCreateUser', chatId], ['answerCallbackQuery', 'callback-id']]);
});

test('non-interrupting command executes without reaching or pre-empting the active conversation', async () => {
    const calls = [];
    const processor = await loadRoutesProcessor({
        calls,
        route: {
            activeConversationPolicy: ActiveConversationPolicy.Preserve,
            canHandle(text) {
                return text === '/progress';
            },
            shouldSendProcessingNotice() {
                return true;
            },
            async execute() {
                calls.push(['routeExecute']);
            },
        },
    });

    await processor.routesProcessor.execute(messageRequest('/progress'));

    assert.deepEqual(calls, [
        ['getOrCreateUser', chatId],
        ['send', chatId, '⏳ Got your message, I’ll be back with an answer.', undefined],
        ['routeExecute'],
    ]);
});

test('normal text continues the active conversation after a non-interrupting command', async () => {
    const calls = [];
    const processor = await loadRoutesProcessor({
        calls,
        textResponse: {text: 'workout reply'},
        route: {
            activeConversationPolicy: ActiveConversationPolicy.Preserve,
            canHandle(text) {
                return text === '/progress';
            },
            shouldSendProcessingNotice() {
                return true;
            },
            async execute() {
                calls.push(['routeExecute']);
            },
        },
    });

    await processor.routesProcessor.execute(messageRequest('/progress'));
    await processor.routesProcessor.execute(messageRequest('bench press 3x10 80kg'));

    assert.deepEqual(calls, [
        ['getOrCreateUser', chatId],
        ['send', chatId, '⏳ Got your message, I’ll be back with an answer.', undefined],
        ['routeExecute'],
        ['getOrCreateUser', chatId],
        ['handleText', chatId, 'bench press 3x10 80kg'],
        ['send', chatId, 'workout reply', undefined],
    ]);
});

test('matched route can opt out of processing notice', async () => {
    const calls = [];
    const processor = await loadRoutesProcessor({
        calls,
        route: {
            activeConversationPolicy: ActiveConversationPolicy.Preempt,
            canHandle() {
                return true;
            },
            shouldSendProcessingNotice() {
                return false;
            },
            async execute() {
                calls.push(['routeExecute']);
            },
        },
    });

    await processor.routesProcessor.execute(messageRequest('/measurements'));

    assert.deepEqual(calls, [['getOrCreateUser', chatId], ['preemptActiveConversation', chatId], ['routeExecute']]);
});

test('unknown route sends localized fallback without processing notice', async () => {
    const calls = [];
    const processor = await loadRoutesProcessor({
        calls,
        routeRegistry: [],
    });

    await processor.routesProcessor.execute(messageRequest('/unknown'));

    assert.deepEqual(calls, [
        ['getOrCreateUser', chatId],
        ['handleText', chatId, '/unknown'],
        ['send', chatId, 'This command isn’t available yet. Try the menu or /start.', undefined],
    ]);
});

async function loadRoutesProcessor(options) {
    return loadModule('src/modules/telegram/routes/routesProcessor.ts', {
        dailyWorkout: (id, sessionId, senderId) => options.calls.push(['dailyWorkout', id, sessionId, senderId]),
        conversationEngine: {
            async handlePhoto(input) {
                options.calls.push(['handlePhoto', input.user.chatId, input.messageId, input.photo[0].file_id, input.caption]);
                return options.photoResponse ?? null;
            },
            async handleText(input) {
                options.calls.push(['handleText', input.user.chatId, input.text]);

                return options.textResponse ?? null;
            },
            async handleCallback(input) {
                options.calls.push(['handleCallback', input.user.chatId, input.callbackData, input.messageId]);

                return options.callbackResponse ?? null;
            },
            async cancel(inputChatId) {
                options.calls.push(['cancel', inputChatId]);

                return options.cancelResponse ?? null;
            },
            async preemptActiveConversation(inputChatId) {
                options.calls.push(['preemptActiveConversation', inputChatId]);
            },
        },
        userRepository: {
            async getOrCreateUser(inputChatId) {
                options.calls.push(['getOrCreateUser', inputChatId]);

                return {chatId: inputChatId, clientId: 777, lang: 'en'};
            },
        },
        messagingService: createMessagingService(options.calls),
        routeRegistry: options.routeRegistry ?? [
            options.route ?? {
                canHandle() {
                    return true;
                },
                shouldSendProcessingNotice() {
                    return true;
                },
                async execute() {
                    options.calls.push(['routeExecute']);
                },
            },
        ],
    });
}

async function loadModule(entryPoint, mocks) {
    globalThis.__telegramRouteMocks = mocks;

    const outfile = path.join(tmpdir(), `telegram-route-${process.pid}-${Date.now()}-${Math.random()}.mjs`);

    await build({
        bundle: true,
        entryPoints: [entryPoint],
        format: 'esm',
        logLevel: 'silent',
        outfile,
        platform: 'node',
        plugins: [routeMocks],
    });

    try {
        return await import(`${pathToFileURL(outfile).href}?cache=${Date.now()}-${Math.random()}`);
    } finally {
        await rm(outfile, {force: true});
    }
}

const routeMocks = {
    name: 'route-mocks',
    setup(buildContext) {
        mockModule(buildContext, /features\/conversations\/engine\.js$/, [
            'export const conversationEngine = globalThis.__telegramRouteMocks.conversationEngine;',
        ]);
        mockModule(buildContext, /features\/messaging\/telegramMessagingService\.js$/, [
            'export const telegramMessagingService = globalThis.__telegramRouteMocks.messagingService;',
        ]);
        mockModule(buildContext, /tgUserRepository\.js$/, [
            'export const tgUserRepository = globalThis.__telegramRouteMocks.userRepository;',
        ]);
        mockModule(buildContext, /DailyWorkoutRoute\.js$/, [
            'export class DailyWorkoutRoute { async execute(context, id, senderId) {',
            'globalThis.__telegramRouteMocks.dailyWorkout(context.chatId, id, senderId);',
            '}}',
        ]);
        mockModule(buildContext, /\/registry\.js$/, [
            'export const MEASUREMENTS_ROUTE = "/measurements";',
            'export const CANCEL_COMMANDS = new Set(["/cancel", "/stop"]);',
            'export const routeRegistry = globalThis.__telegramRouteMocks.routeRegistry ?? [];',
        ]);
    },
};

function mockModule(buildContext, filter, contents) {
    const namespace = `mock-${String(filter)}`;
    buildContext.onResolve({filter}, () => ({namespace, path: 'mock'}));
    buildContext.onLoad({filter: /^mock$/, namespace}, () => ({contents: contents.join('\n'), loader: 'js'}));
}

function createMessagingService(calls) {
    return {
        async answerCallbackQuery(callbackQueryId) {
            calls.push(['answerCallbackQuery', callbackQueryId]);
        },
        async removeReplyMarkup(context, messageId) {
            calls.push(['removeReplyMarkup', context.chatId, messageId]);
        },
        async sendMessage(context, text, replyMarkup) {
            calls.push(['send', context.chatId, text, replyMarkup]);
        },
        async sendWithMedia(context, media) {
            calls.push(['sendWithMedia', context.chatId, media]);
        },
        async sendErrorMessage(chatId, text) {
            calls.push(['error', chatId, text]);
        },
    };
}

function messageRequest(text) {
    return {
        update_id: 1,
        message: {
            message_id: 1001,
            text,
            chat: {id: chatId},
            from: {id: chatId, is_bot: false, first_name: 'Test'},
        },
    };
}

function callbackRequest(data) {
    return {
        update_id: 1,
        callback_query: {
            id: 'callback-id',
            data,
            from: {id: chatId, is_bot: false, first_name: 'Test'},
            message: {
                message_id: 1001,
                chat: {id: chatId},
            },
        },
    };
}

test('private photo dispatch preserves image metadata and rejects an unrelated sender', async () => {
    const calls = [];
    const processor = await loadRoutesProcessor({calls, routeRegistry: []});
    const request = messageRequest(undefined);
    request.message.chat.type = 'private';
    request.message.date = 1774737000;
    request.message.photo = [{file_id: 'file', width: 20, height: 30}];
    request.message.caption = '150 g chicken';
    await processor.routesProcessor.execute(request);
    assert.deepEqual(calls, [
        ['getOrCreateUser', chatId], ['handlePhoto', chatId, 1001, 'file', '150 g chicken'],
    ]);
    calls.length = 0;
    request.message.from.id = chatId + 1;
    await processor.routesProcessor.execute(request);
    assert.deepEqual(calls.splice(0), [['getOrCreateUser', chatId]]);
    request.message.from.id = chatId;
    request.message.chat.type = 'group';
    await processor.routesProcessor.execute(request);
    assert.deepEqual(calls, [['getOrCreateUser', chatId]]);
});
