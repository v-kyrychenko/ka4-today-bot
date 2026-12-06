import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {loadSourceModule} from '../../../helpers/loadSourceModule.mjs';

const loggingPlugin = {
    name: 'request-logging',
    setup(context) {
        context.onResolve({filter: /shared\/logging\/index\.js$/}, () => ({path: 'log', namespace: 'request-log'}));
        context.onLoad({filter: /.*/, namespace: 'request-log'}, () => ({
            contents: `
                export const log = (...args) => globalThis.__apiRequestLogs.push(['info', ...args]);
                export const logError = (...args) => globalThis.__apiRequestLogs.push(['error', ...args]);
            `,
            loader: 'js',
        }));
    },
};

test('shared API controllers log request start and finish for every response', async (t) => {
    try {
        for (const name of ['createRouteKeyController', 'createMethodController']) {
            const module = await loadSourceModule(`src/shared/http/controllers/${name}.ts`, [loggingPlugin]);
            const routeKey = 'GET /example';
            const key = name === 'createRouteKeyController' ? routeKey : 'GET';
            const event = {
                requestContext: {routeKey, http: {method: 'GET', path: '/example'}},
                headers: {authorization: 'secret-token'},
                body: 'private-body',
            };

            for (const statusCode of [200, 400, 401, 403, 500, 405]) {
                await t.test(`${name}: logs completion with status ${statusCode}`, async () => {
                    globalThis.__apiRequestLogs = [];
                    const response = {statusCode, body: '{}'};
                    const action = async () => {
                        assert.equal(globalThis.__apiRequestLogs[0][1],
                            '### example:start: GET request to url = /example, body = #hidden');
                        if (statusCode >= 400) {
                            const error = new Error('Request failed');
                            error.statusCode = statusCode;
                            throw error;
                        }
                        return response;
                    };
                    const controller = module[name]('example', statusCode === 405 ? {} : {[key]: action});
                    const result = await controller(event);
                    assert.equal(result.statusCode, statusCode);
                    if (statusCode === 200) assert.equal(result, response);

                    assert.equal(globalThis.__apiRequestLogs.length, 2);
                    const [start, stop] = globalThis.__apiRequestLogs;
                    assert.equal(start[0], 'info');
                    assert.equal(start[1], '### example:start: GET request to url = /example, body = #hidden');
                    assert.equal(stop[0], statusCode >= 400 ? 'error' : 'info');
                    const outcome = statusCode >= 400 ? 'api-level error: ' : '';
                    assert.ok(stop[1].startsWith(`### example:stop: ${outcome}GET response from url = /example,`));
                    assert.match(stop[1], new RegExp(`status = ${statusCode}, time = \\d+ ms, response = `));
                    if (statusCode === 200) assert.ok(stop[1].endsWith('response = #hidden'));
                    assert.doesNotMatch(JSON.stringify(globalThis.__apiRequestLogs), /secret-token|private-body/);
                });
            }
        }
    } finally {
        delete globalThis.__apiRequestLogs;
    }
});
