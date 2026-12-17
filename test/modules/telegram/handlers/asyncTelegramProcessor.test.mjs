import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {loadSourceModule} from '../../../helpers/loadSourceModule.mjs';

test('SQS processor validates object and string envelopes before dispatching Telegram routes', async (t) => {
    const calls = [];
    const errors = [];
    t.mock.method(console, 'error', (line) => errors.push(line));
    globalThis.__telegramBoundaryProcessor = {
        execute: async (...args) => calls.push(args),
    };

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
        const update = {
            update_id: 123,
            message: {chat: {id: -100123}, text: 'hello', extra_field: 'preserved'},
            future_field: true,
        };

        const context = {jobData: {values: [1, 2]}};
        for (const envelope of [{request: update}, {request: JSON.stringify(update), context}]) {
            const response = await handler({Records: [{body: JSON.stringify(envelope)}]});
            assert.equal(response.statusCode, 200);
        }

        assert.deepEqual(calls, [[update, undefined], [update, context]]);

        for (const request of [[], null, {message: {chat: {id: '42'}}}]) {
            const response = await handler({Records: [{messageId: 'record-1', body: JSON.stringify({request})}]});
            assert.equal(response.statusCode, 500);
        }

        assert.equal(calls.length, 2);
        assert.match(errors[0], /"messageId":"record-1","phase":"parse-envelope","status":500/);

        globalThis.__telegramBoundaryProcessor.execute = async () => {
            throw new Error('Route failed');
        };
        const failed = await handler({Records: [{messageId: 'record-2', body: JSON.stringify({request: update})}]});
        assert.equal(failed.statusCode, 500);
        assert.match(errors.at(-1), /"messageId":"record-2","phase":"dispatch","status":500/);
        assert.match(errors.at(-1), /"message":"Route failed"/);

        assert.throws(() => extractBody('{'), /Invalid JSON in body string/);
        assert.throws(() => extractBody(null), /Missing request body/);
        assert.throws(() => extractBody([]), /Unsupported body format/);
    } finally {
        delete globalThis.__telegramBoundaryProcessor;
    }
});
