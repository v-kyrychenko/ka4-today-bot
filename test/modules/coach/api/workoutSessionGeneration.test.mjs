import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {loadSourceModule} from '../../../helpers/loadSourceModule.mjs';

const summary = {scheduleCount: 3, insertedCount: 6, horizonDate: '2026-12-19'};

const plugin = {
    name: 'manual-generation-dependencies',
    setup(context) {
        context.onResolve({filter: /appInitializer\.js$/}, () => ({path: 'init', namespace: 'manual-generation'}));
        context.onResolve({filter: /coachRepository\.js$/}, () => ({path: 'coach', namespace: 'manual-generation'}));
        context.onResolve({filter: /extendWorkoutSessionHorizon\.js$/}, () => ({
            path: 'generate',
            namespace: 'manual-generation',
        }));
        context.onResolve({filter: /(?:get|save)WorkoutSchedule\.js$/}, () => ({
            path: 'schedule',
            namespace: 'manual-generation',
        }));
        context.onResolve({filter: /saveWorkoutPlan\.js$/}, () => ({path: 'plan', namespace: 'manual-generation'}));
        context.onResolve({filter: /saveWorkoutResults\.js$/}, () => ({path: 'results', namespace: 'manual-generation'}));
        context.onResolve({filter: /listWorkoutSessions\.js$/}, () => ({path: 'list', namespace: 'manual-generation'}));
        context.onResolve({filter: /getWorkout\.js$/}, () => ({path: 'detail', namespace: 'manual-generation'}));
        context.onLoad({filter: /.*/, namespace: 'manual-generation'}, ({path}) => {
            if (path === 'init') {
                return {contents: 'export const initializeApp = async () => {};', loader: 'js'};
            }

            if (path === 'schedule') {
                return {
                    contents: `
                        export async function getWorkoutSchedule() { throw new Error("Unexpected schedule read"); }
                        export async function saveWorkoutSchedule() { throw new Error("Unexpected schedule save"); }
                    `,
                    loader: 'js',
                };
            }

            if (path === 'plan') {
                return {
                    contents: 'export async function saveWorkoutPlan() { throw new Error("Unexpected plan save"); }',
                    loader: 'js',
                };
            }

            if (path === 'results') {
                return {
                    contents:
                        'export async function saveWorkoutResults() { throw new Error("Unexpected results save"); }',
                    loader: 'js',
                };
            }

            if (path === 'list') {
                return {
                    contents:
                        'export async function listWorkoutSessions() { throw new Error("Unexpected session list"); }',
                    loader: 'js',
                };
            }

            if (path === 'detail') {
                return {
                    contents: 'export async function getWorkoutById() { throw new Error("Unexpected workout read"); }',
                    loader: 'js',
                };
            }

            if (path === 'coach') {
                return {
                    contents: `export const coachRepository = {
                        findBySubject: async (subject) => subject === 'linked' ? {id: 42} : null,
                    };`,
                    loader: 'js',
                };
            }

            return {
                contents: `export async function extendWorkoutSessionHorizon(...args) {
                    globalThis.__manualGeneration.calls.push(args);
                    if (globalThis.__manualGeneration.fail) throw new Error('simulated generation failure');
                    return globalThis.__manualGeneration.summary;
                }`,
                loader: 'js',
            };
        });
    },
};

test('manual session generation is authenticated and delegates to the shared use case', async (t) => {
    const previousLocal = process.env.AWS_SAM_LOCAL;
    delete process.env.AWS_SAM_LOCAL;
    globalThis.__manualGeneration = {calls: [], fail: false, summary};

    try {
        const {handler} = await loadSourceModule('src/modules/coach/workouts/api/index.ts', [plugin]);
        const event = (claims = {sub: 'linked', token_use: 'access'}) => ({
            requestContext: {
                routeKey: 'POST /v1/workouts/generate',
                authorizer: {jwt: {claims}},
            },
        });

        await t.test('returns the shared generation summary with no request body required', async () => {
            const response = await handler(event());
            assert.equal(response.statusCode, 200);
            assert.deepEqual(JSON.parse(response.body), summary);
            assert.equal(globalThis.__manualGeneration.calls.length, 1);
            assert.deepEqual(globalThis.__manualGeneration.calls[0], [{coachId: 42}]);
        });

        await t.test('caller-supplied coach IDs cannot override the authenticated coach', async () => {
            const response = await handler({
                ...event(),
                body: JSON.stringify({coachId: 99}),
                queryStringParameters: {coachId: '99'},
            });
            assert.equal(response.statusCode, 200);
            assert.deepEqual(globalThis.__manualGeneration.calls.at(-1), [{coachId: 42}]);
        });

        await t.test('rejects missing authentication and unknown coaches before generating', async () => {
            const before = globalThis.__manualGeneration.calls.length;

            for (const claims of [{}, {sub: 'linked', token_use: 'id'}]) {
                assert.equal((await handler(event(claims))).statusCode, 401);
            }

            assert.equal((await handler(event({sub: 'unknown', token_use: 'access'}))).statusCode, 403);
            assert.equal(globalThis.__manualGeneration.calls.length, before);
        });

        await t.test('uses the existing server-error response when generation fails', async () => {
            globalThis.__manualGeneration.fail = true;
            assert.equal((await handler(event())).statusCode, 500);
        });
    } finally {
        if (previousLocal === undefined) {
            delete process.env.AWS_SAM_LOCAL;
        } else {
            process.env.AWS_SAM_LOCAL = previousLocal;
        }

        delete globalThis.__manualGeneration;
    }
});
