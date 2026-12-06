import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {loadSourceModule} from '../../helpers/loadSourceModule.mjs';

test('environment schemas validate typed Postgres config independently of bot secrets', async () => {
    const fixtures = {
        POSTGRES_HOST: 'localhost',
        POSTGRES_PORT: '5432',
        POSTGRES_DB: 'test',
        POSTGRES_USER: 'test',
        POSTGRES_PASSWORD: '',
        POSTGRES_SSL: 'false',
        TELEGRAM_BOT_TOKEN: 'test-token',
        TELEGRAM_SECURITY_TOKEN: 'test-security-token',
        OPENAI_API_KEY: 'test-key',
        OPENAI_PROJECT_ID: 'test-project',
        MAIN_MESSAGE_QUEUE_URL: 'https://example.test/queue',
    };
    const previous = Object.fromEntries(Object.keys(fixtures)
        .map((key) => [key, process.env[key]]));
    Object.assign(process.env, fixtures);

    try {
        const {parseEnvironment} = await loadSourceModule('src/app/config/getEnvVar.ts');
        const {postgresEnvironmentSchema} = await loadSourceModule('src/app/config/postgresEnv.ts');
        const {botEnvironmentSchema} = await loadSourceModule('src/app/config/env.ts');
        const config = parseEnvironment(postgresEnvironmentSchema);
        assert.equal(config.POSTGRES_PORT, 5432);
        assert.equal(config.POSTGRES_SSL, false);

        process.env.POSTGRES_SSL = 'true';
        assert.equal(parseEnvironment(postgresEnvironmentSchema).POSTGRES_SSL, true);
        delete process.env.POSTGRES_SSL;
        assert.equal(parseEnvironment(postgresEnvironmentSchema).POSTGRES_SSL, false);

        for (const port of ['0', '65536', 'text', '1.5', '']) {
            process.env.POSTGRES_PORT = port;
            assert.throws(() => parseEnvironment(postgresEnvironmentSchema), /POSTGRES_PORT/);
        }

        process.env.POSTGRES_PORT = '5432';
        process.env.POSTGRES_SSL = 'invalid-sensitive-value';
        assert.throws(
            () => parseEnvironment(postgresEnvironmentSchema),
            (error) => {
                assert.equal(error.message, 'Invalid environment configuration: POSTGRES_SSL');

                return true;
            },
        );
        delete process.env.POSTGRES_SSL;

        for (const key of [
            'TELEGRAM_BOT_TOKEN',
            'TELEGRAM_SECURITY_TOKEN',
            'OPENAI_API_KEY',
            'OPENAI_PROJECT_ID',
            'MAIN_MESSAGE_QUEUE_URL',
        ]) {
            delete process.env[key];
        }

        assert.equal(parseEnvironment(postgresEnvironmentSchema).POSTGRES_DB, 'test');
        assert.throws(() => parseEnvironment(botEnvironmentSchema), /TELEGRAM_BOT_TOKEN/);
        await loadSourceModule('src/app/config/postgresEnv.ts');
    } finally {
        for (const [key, value] of Object.entries(previous)) {
            if (value === undefined) {
                delete process.env[key];
            } else {
                process.env[key] = value;
            }
        }
    }
});
