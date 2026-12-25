import {strict as assert} from 'node:assert';
import {spawnSync} from 'node:child_process';
import {test} from 'node:test';
import {build} from 'esbuild';

const botVariables = [
    'TELEGRAM_BOT_TOKEN',
    'TELEGRAM_SECURITY_TOKEN',
    'OPENAI_API_KEY',
    'OPENAI_PROJECT_ID',
    'MAIN_MESSAGE_QUEUE_URL',
];

test('coach handlers initialize with only PostgreSQL config and dispatch existing routes', async (t) => {
    const cases = [
        {
            name: 'client route requires authentication before path validation',
            entry: 'src/modules/coach/clients/api/index.ts',
            event: {
                requestContext: {routeKey: 'GET /v1/clients/{clientId}'},
                pathParameters: {clientId: 'invalid'},
            },
            status: 401,
            message: 'An access token is required',
        },
        {
            name: 'exercise route requires authentication before query validation',
            entry: 'src/modules/coach/exercise/api/index.ts',
            event: {requestContext: {routeKey: 'GET /v1/exercises'}},
            status: 401,
            message: 'An access token is required',
        },
    ];

    for (const scenario of cases) {
        await t.test(scenario.name, async () => {
            const bundle = await build({
                entryPoints: [scenario.entry],
                bundle: true,
                write: false,
                platform: 'node',
                format: 'cjs',
                logLevel: 'silent',
            });
            const env = {
                ...process.env,
                POSTGRES_HOST: 'localhost',
                POSTGRES_PORT: '5432',
                POSTGRES_DB: 'coach_test',
                POSTGRES_USER: 'coach_test',
            };

            for (const key of botVariables) {
                delete env[key];
            }
            delete env.AWS_SAM_LOCAL;
            delete env.LOCAL_AUTH_SUB;

            const assertion = `
                {
                const assert = require('node:assert/strict');
                module.exports.handler(${JSON.stringify(scenario.event)}).then((response) => {
                    assert.equal(response.statusCode, ${scenario.status ?? 400});
                    assert.equal(JSON.parse(response.body).message, ${JSON.stringify(scenario.message)});
                }).catch((error) => { console.error(error); process.exitCode = 1; });
                }
            `;
            const result = spawnSync(process.execPath, ['--input-type=commonjs'], {
                input: bundle.outputFiles[0].text + assertion,
                env,
                encoding: 'utf8',
                timeout: 10000,
            });
            assert.ifError(result.error);
            assert.equal(result.status, 0, result.stderr || result.stdout);
        });
    }
});
