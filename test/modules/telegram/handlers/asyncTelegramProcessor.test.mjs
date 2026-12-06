import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {loadSourceModule} from '../../../helpers/loadSourceModule.mjs';

test('SQS processor validates object and string envelopes before dispatching Telegram routes', async () => {
    const calls = [];
    globalThis.__telegramBoundaryProcessor = {execute: async (update) => calls.push(update)};

    try {
        const {handler, extractBody} = await loadSourceModule(
            'src/modules/telegram/handlers/asyncTelegramProcessor.ts',
            [
                {
                    name: 'telegram-boundary',
                    setup(context) {
                        context.onResolve({filter: /withAppInitialization\.js$/}, () => ({
                            path: 'init',
                            namespace: 'boundary',
                        }));
                        context.onResolve({filter: /routesProcessor\.js$/}, () => ({
                            path: 'routes',
                            namespace: 'boundary',
                        }));
                        context.onLoad({filter: /.*/, namespace: 'boundary'}, (args) => ({
                            contents:
                                args.path === 'init'
                                    ? 'export const withAppInitialization = handler => handler;'
                                    : 'export const routesProcessor = globalThis.__telegramBoundaryProcessor;',
                            loader: 'js',
                        }));
                    },
                },
            ],
        );
        const update = {update_id: 123, message: {chat: {id: -100123}, text: 'hello'}, future_field: true};

        for (const request of [update, JSON.stringify(update)]) {
            const response = await handler({Records: [{body: JSON.stringify({request})}]});
            assert.equal(response.statusCode, 200);
        }

        assert.equal(calls.length, 2);
        assert.equal(calls[0].message.chat.id, -100123);
        assert.equal(calls[0].future_field, true);

        for (const request of [[], null, {message: {chat: {id: '42'}}}]) {
            const response = await handler({Records: [{body: JSON.stringify({request})}]});
            assert.equal(response.statusCode, 500);
        }

        assert.equal(calls.length, 2);
        assert.throws(() => extractBody('{'), /Invalid JSON in body string/);
        assert.throws(() => extractBody(null), /Missing request body/);
        assert.throws(() => extractBody([]), /Unsupported body format/);
    } finally {
        delete globalThis.__telegramBoundaryProcessor;
    }
});
