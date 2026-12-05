import {strict as assert} from 'node:assert';
import {copyFile, mkdtemp, rm} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import path from 'node:path';

const artifacts = [
    'GenerateWorkoutSessions/cronGenerateWorkoutSessions.js',
    'HttpApiWorkoutRoutes/index.js',
];
const directory = await mkdtemp(path.join(tmpdir(), 'ka4-workout-artifact-'));

// Lambda loads the SAM CommonJS bundle outside this repository's ESM package scope.
const environment = {
    POSTGRES_HOST: 'localhost', POSTGRES_PORT: '5432', POSTGRES_DB: 'artifact-check',
    POSTGRES_USER: 'artifact-check', POSTGRES_PASSWORD: '', POSTGRES_SSL: 'false',
    WORKOUT_GENERATION_HORIZON_DAYS: '14',
};

try {
    for (const name of Object.keys(process.env)) {
        if (name.startsWith('TELEGRAM_') || name.startsWith('OPENAI_') || name === 'MAIN_MESSAGE_QUEUE_URL') {
            delete process.env[name];
        }
    }
    Object.assign(process.env, environment);

    for (const artifact of artifacts) {
        const isolatedArtifact = path.join(directory, `${path.basename(path.dirname(artifact))}.cjs`);
        await copyFile(path.resolve('.aws-sam/build-coach', artifact), isolatedArtifact);

        const {handler} = createRequire(import.meta.url)(isolatedArtifact);
        assert.equal(typeof handler, 'function', 'Built Lambda must export a handler without bot configuration');
    }

    process.stdout.write('Workout generation artifacts loaded successfully without Telegram/OpenAI configuration.\n');
} finally {
    await rm(directory, {recursive: true, force: true});
}
