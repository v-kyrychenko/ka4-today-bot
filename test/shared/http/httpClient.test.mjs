import {strict as assert} from 'node:assert';
import {rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {test} from 'node:test';
import {pathToFileURL} from 'node:url';
import {build} from 'esbuild';

test('httpRequest uses logUrl for logs and error messages', async () => {
    const module = await loadHttpClient();
    const logs = [];
    const errors = [];

    globalThis.__httpClientTestLogs = {logs, errors};
    globalThis.fetch = async (url) => {
        assert.equal(url, 'https://example.com/secret');

        return new Response(JSON.stringify({message: 'failed'}), {
            status: 500,
            headers: {'Content-Type': 'application/json'},
        });
    };

    await assert.rejects(
        module.httpRequest({
            method: 'POST',
            path: '/secret',
            endpointUrl: 'https://example.com',
            logUrl: 'https://example.com/****',
            headers: {'Content-Type': 'application/json'},
            body: {hello: 'world'},
            label: 'HTTP',
            errorClass: Error,
        }),
        (error) => {
            assert.match(error.message, /https:\/\/example\.com\/\*\*\*\*/);
            assert.doesNotMatch(error.message, /https:\/\/example\.com\/secret/);

            return true;
        },
    );

    assert.match(logs[0], /https:\/\/example\.com\/\*\*\*\*/);
    assert.doesNotMatch(logs[0], /https:\/\/example\.com\/secret/);
    assert.match(errors[0], /https:\/\/example\.com\/\*\*\*\*/);
    assert.doesNotMatch(errors[0], /https:\/\/example\.com\/secret/);
});

test('httpRequest keeps original logging behavior when logUrl is omitted', async () => {
    const module = await loadHttpClient();
    const logs = [];
    const errors = [];

    globalThis.__httpClientTestLogs = {logs, errors};
    globalThis.fetch = async () =>
        new Response(JSON.stringify({ok: true}), {
            status: 200,
            headers: {'Content-Type': 'application/json'},
        });

    await module.httpRequest({
        method: 'GET',
        path: '/plain',
        endpointUrl: 'https://example.com',
        label: 'HTTP',
    });

    assert.match(logs[0], /https:\/\/example\.com\/plain/);
    assert.match(logs[1], /https:\/\/example\.com\/plain/);
    assert.equal(errors.length, 0);
});

test('buildRequest passes FormData through and uses a safe printable marker', async () => {
    const module = await loadHttpClient();
    const formData = new FormData();
    formData.set('caption', 'hello');

    const {requestInit, printableBody} = module.buildRequest('POST', {}, formData);

    assert.equal(requestInit.body, formData);
    assert.equal(printableBody, '#form-data');
});

test('hidePayload keeps both request and provider errors out of logs and thrown messages', async (context) => {
    const module = await loadHttpClient();
    const logs = [];
    const errors = [];
    const workoutNote = 'private workout note';
    globalThis.__httpClientTestLogs = {logs, errors};
    context.mock.method(globalThis, 'fetch', async (_url, options) => {
        assert.match(options.body, /private workout note/);
        return new Response(JSON.stringify({description: workoutNote}), {status: 400});
    });

    await assert.rejects(module.httpRequest({
        method: 'POST',
        path: 'https://example.com/telegram',
        body: {text: workoutNote},
        hidePayload: true,
    }), (error) => {
        assert.equal(error.status, 400);
        assert.doesNotMatch(error.message, /private workout note/);
        return true;
    });
    assert.match(logs.join('\n'), /body = #hidden/);
    assert.match(errors.join('\n'), /status = 400.*response = #hidden/);
    assert.doesNotMatch([...logs, ...errors].join('\n'), /private workout note/);
});

test('httpRequest preserves omitted defaults and explicit response visibility', async (context) => {
    const module = await loadHttpClient();
    const logs = [];
    const errors = [];
    const requests = [];

    globalThis.__httpClientTestLogs = {logs, errors};
    context.mock.method(globalThis, 'fetch', async (url, init) => {
        requests.push({url, init});

        return new Response(JSON.stringify({message: 'visible response'}));
    });

    assert.deepEqual(await module.httpRequest({path: 'https://example.com/defaults'}), {
        message: 'visible response',
    });
    assert.deepEqual(requests[0], {
        url: 'https://example.com/defaults',
        init: {method: 'GET', headers: {}},
    });
    assert.match(logs[0], /### HTTP:start: GET/);
    assert.match(logs[1], /response = #hidden/);

    await module.httpRequest({path: 'https://example.com/visible', hideResponse: false});

    assert.match(logs[3], /visible response/);
    assert.equal(errors.length, 0);
});

test('httpRequest normalizes low-level failures with the custom error and masked target', async (context) => {
    const module = await loadHttpClient();
    const logs = [];
    const errors = [];

    class RequestError extends Error {}

    globalThis.__httpClientTestLogs = {logs, errors};
    context.mock.method(globalThis, 'fetch', () => Promise.reject(new Error('Connection\n failed')));

    await assert.rejects(
        module.httpRequest({
            path: 'https://example.com/secret',
            logUrl: 'https://example.com/****',
            errorClass: RequestError,
        }),
        (error) => {
            assert.ok(error instanceof RequestError);
            assert.equal(error.message, 'Failed HTTP request to https://example.com/****: Connection failed');

            return true;
        },
    );

    assert.equal(errors.length, 1);
    assert.doesNotMatch(errors[0], /secret/);
});

async function loadHttpClient() {
    const outfile = path.join(tmpdir(), `http-client-${process.pid}-${Date.now()}-${Math.random()}.mjs`);

    await build({
        bundle: true,
        entryPoints: ['src/shared/http/httpClient.ts'],
        format: 'esm',
        logLevel: 'silent',
        outfile,
        platform: 'node',
        plugins: [httpClientMocks],
    });

    try {
        return await import(`${pathToFileURL(outfile).href}?cache=${Date.now()}`);
    } finally {
        await rm(outfile, {force: true});
    }
}

const httpClientMocks = {
    name: 'http-client-mocks',
    setup(buildContext) {
        buildContext.onResolve({filter: /^#app\/shared\/logging\/index\.js$/}, () => ({
            namespace: 'http-client-mock',
            path: 'logging',
        }));

        buildContext.onLoad({filter: /^logging$/, namespace: 'http-client-mock'}, () => ({
            contents: [
                'export function log(message) {',
                '    globalThis.__httpClientTestLogs.logs.push(message);',
                '}',
                'export function logError(message) {',
                '    globalThis.__httpClientTestLogs.errors.push(message);',
                '}',
            ].join('\n'),
            loader: 'js',
        }));
    },
};
