import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {loadSourceModule} from '../../../helpers/loadSourceModule.mjs';

test('measurement HTTP boundary validates before auth/persistence and maps valid data', async () => {
    const calls = {auth: [], store: []};
    globalThis.__measurementBoundaryMocks = {
        miniAppService: {
            validate: (value) => {
                calls.auth.push(value);

                return {id: 42};
            },
        },
        tgUserRepository: {findActiveByChatId: async () => ({clientId: 777})},
        bodyMeasurementService: {store: async (value) => calls.store.push(value)},
    };

    try {
        const {handleBodyMeasurementsCreate} = await loadSourceModule(
            'src/modules/telegram/handlers/bodyMeasurements.ts',
            [
                {
                    name: 'measurement-boundary',
                    setup(context) {
                        context.onResolve(
                            {filter: /\/(miniAppService|tgUserRepository|bodyMeasurementService)\.js$/},
                            (args) => ({
                                path: args.path.split('/')
                                    .pop()
                                    .replace('.js', ''),
                                namespace: 'measurement-boundary',
                            }),
                        );
                        context.onLoad({filter: /.*/, namespace: 'measurement-boundary'}, (args) => ({
                            contents: `export const ${args.path} = globalThis.__measurementBoundaryMocks.${args.path};`,
                            loader: 'js',
                        }));
                    },
                },
            ],
        );
        const request = {
            initData: 'signed-data',
            measuredAt: '2024-01-01',
            measurements: [{type: 'WEIGHT', value: 78.5, unit: 'kg'}],
        };

        for (const body of [undefined, '{', '[]', '{}', JSON.stringify({...request, extra: true})]) {
            await assert.rejects(handleBodyMeasurementsCreate({body}), {statusCode: 400});
        }

        assert.deepEqual(calls, {auth: [], store: []});
        assert.equal((await handleBodyMeasurementsCreate({body: JSON.stringify(request)})).statusCode, 201);
        assert.deepEqual(calls.auth, ['signed-data']);
        assert.deepEqual(calls.store, [
            [
                {
                    clientId: 777,
                    createdAt: '2024-01-01',
                    amount: 78.5,
                    type: 'WEIGHT',
                    unitKey: 'kg',
                },
            ],
        ]);
    } finally {
        delete globalThis.__measurementBoundaryMocks;
    }
});
