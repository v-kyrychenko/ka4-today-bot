import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {loadSourceModule} from '../../../../helpers/loadSourceModule.mjs';

test('sendWithMedia preserves media selection, captions, and error handling', async (context) => {
    const calls = [];
    const errors = [];
    const sendFailure = new Error('Telegram unavailable');

    globalThis.__messagingStyleMocks = {
        messageLogRepository: {},
        telegramClient: {
            sendPhoto: (...args) => {
                calls.push(['photo', ...args]);

                return args[1] === 'failed.jpg' ? Promise.reject(sendFailure) : Promise.resolve();
            },
            sendMediaGroup: (...args) => {
                calls.push(['group', ...args]);

                return Promise.resolve();
            },
        },
        logError: (...args) => errors.push(args),
    };
    context.after(() => {
        delete globalThis.__messagingStyleMocks;
    });

    const {sendWithMedia} = await loadSourceModule(
        'src/modules/telegram/features/messaging/telegramMessagingService.ts',
        [messagingMocks],
    );

    await sendWithMedia({chatId: 42}, ['single.jpg'], 'default caption');
    await sendWithMedia({chatId: 42}, [{url: 'own.jpg', caption: 'own caption'}], 'default caption');
    await sendWithMedia({chatId: 42}, [{url: 'empty.jpg', caption: ''}], 'default caption');
    await sendWithMedia({chatId: 42}, [{url: 'fallback.jpg'}], 'default caption');

    assert.deepEqual(calls, [
        ['photo', 42, 'single.jpg', 'default caption'],
        ['photo', 42, 'own.jpg', 'own caption'],
        ['photo', 42, 'empty.jpg', ''],
        ['photo', 42, 'fallback.jpg', 'default caption'],
    ]);

    const group = ['first.jpg', {url: 'second.jpg', caption: 'second caption'}];
    const buffer = Buffer.from('image');

    await sendWithMedia({chatId: 42}, group, 'group caption');
    await sendWithMedia({chatId: 42}, {buffer}, 'buffer caption');

    assert.deepEqual(calls.slice(4), [
        ['group', 42, group, 'group caption'],
        ['photo', 42, {data: buffer, filename: 'image.png'}, 'buffer caption'],
    ]);

    await sendWithMedia({chatId: 42}, []);
    await sendWithMedia({chatId: 42}, ['failed.jpg']);
    await assert.rejects(sendWithMedia({chatId: null}, ['single.jpg']), /chatId is mandatory/);

    assert.equal(errors.length, 2);
    assert.equal(errors[0][1].message, 'imageUrls is mandatory');
    assert.equal(errors[1][1], sendFailure);
    assert.equal(calls.length, 7);
});

test('sendMessage forwards reply markup and logs the sent text', async (context) => {
    const sent = [];
    const logged = [];
    globalThis.__messagingStyleMocks = {
        telegramClient: {sendMessage: async (...args) => sent.push(args)},
        messageLogRepository: {logSentMessage: async (entry) => logged.push(entry)},
    };
    context.after(() => {
        delete globalThis.__messagingStyleMocks;
    });

    const {sendMessage} = await loadSourceModule(
        'src/modules/telegram/features/messaging/telegramMessagingService.ts',
        [messagingMocks],
    );
    const request = {chatId: 42};
    const markup = {remove_keyboard: true};
    await sendMessage(request, 'Generated reply', markup);
    await sendMessage(request, 'Plain reply');

    assert.deepEqual(sent, [[42, 'Generated reply', markup], [42, 'Plain reply', undefined]]);
    assert.deepEqual(logged, [
        {chatId: 42, messageText: 'Generated reply'},
        {chatId: 42, messageText: 'Plain reply'},
    ]);
});

const messagingMocks = {
    name: 'messaging-style-mocks',
    setup(buildContext) {
        const modules = {
            '#app/infrastructure/integrations/telegram/telegramClient.js':
                'export const telegramClient = globalThis.__messagingStyleMocks.telegramClient;',
            '#app/modules/telegram/repository/tgMessageLogRepository.js':
                'export const tgMessageLogRepository = globalThis.__messagingStyleMocks.messageLogRepository;',
            '#app/modules/telegram/repository/tgUserRepository.js': 'export const tgUserRepository = {};',
            '#app/shared/logging/index.js':
                'export const log = () => {}; export const logError = globalThis.__messagingStyleMocks.logError;',
        };

        buildContext.onResolve({filter: /^#app\//}, ({path}) =>
            modules[path] ? {path, namespace: 'messaging-style-mock'} : undefined,
        );
        buildContext.onLoad({filter: /.*/, namespace: 'messaging-style-mock'}, ({path}) => ({
            contents: modules[path],
            loader: 'js',
        }));
    },
};
