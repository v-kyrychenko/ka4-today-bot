import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {loadSourceModule} from '../../../helpers/loadSourceModule.mjs';

test('createResponse sends configured output and reasoning settings at the request root', async () => {
    const plugin = {
        name: 'openai-request',
        setup(context) {
            context.onResolve({filter: /app\/config\/env\.js$/}, () => ({path: 'env', namespace: 'openai-test'}));
            context.onResolve({filter: /http\/httpClient\.js$/}, () => ({path: 'http', namespace: 'openai-test'}));
            context.onLoad({filter: /.*/, namespace: 'openai-test'}, ({path}) => ({
                contents: path === 'env'
                    ? 'export const OPENAI_API_KEY = "test"; export const OPENAI_PROJECT_ID = "";'
                    : `export async function httpRequest(request) {
                        globalThis.__openAiRequest = JSON.parse(JSON.stringify(request));
                        return {id: 'response_1', status: 'completed', output: []};
                    }`,
                loader: 'js',
            }));
        },
    };
    try {
        const {createResponse} = await loadSourceModule(
            'src/infrastructure/integrations/openai/openAiClient.ts', [plugin],
        );
        const {storedOpenAiConfigSchema} = await loadSourceModule('src/shared/types/openai.ts');
        for (const background of [false, true]) {
            await createResponse({
                systemPrompt: 'System', userPrompt: 'User', model: null, temperature: null,
                config: storedOpenAiConfigSchema.parse({max_output_tokens: 300, reasoning: {effort: 'none'}}),
                background,
            });
            const {body} = globalThis.__openAiRequest;
            assert.equal(body.model, 'gpt-6-luna');
            assert.equal(body.max_output_tokens, 300);
            assert.deepEqual(body.reasoning, {effort: 'none'});
            assert.equal(body.background, background);
            assert.equal(body.store, background);
        }
        await createResponse({
            systemPrompt: 'System', userPrompt: 'User', model: null, temperature: 0,
            vectorStoreIds: ['vs_1'],
            config: storedOpenAiConfigSchema.parse({max_output_tokens: 600, reasoning: {effort: 'high'}}),
        });
        assert.equal(globalThis.__openAiRequest.body.max_output_tokens, 600);
        assert.deepEqual(globalThis.__openAiRequest.body.reasoning, {effort: 'high'});
        assert.equal(Object.hasOwn(globalThis.__openAiRequest.body, 'temperature'), false);
        assert.deepEqual(globalThis.__openAiRequest.body.tools, [{type: 'file_search', vector_store_ids: ['vs_1']}]);
        await createResponse({
            systemPrompt: 'System', userPrompt: 'User', model: 'gpt-6-luna', temperature: null,
            config: storedOpenAiConfigSchema.parse({reasoning: {effort: 'low'}, max_output_tokens: 500}),
            imageDataUrl: 'data:image/jpeg;base64,example',
        });
        assert.deepEqual(globalThis.__openAiRequest.body.input[1].content, [
            {type: 'input_text', text: 'User'},
            {type: 'input_image', image_url: 'data:image/jpeg;base64,example', detail: 'auto'},
        ]);
        assert.equal(globalThis.__openAiRequest.body.store, false);
        assert.deepEqual(globalThis.__openAiRequest.body.reasoning, {effort: 'low'});
        assert.equal(globalThis.__openAiRequest.body.max_output_tokens, 500);
        assert.equal(globalThis.__openAiRequest.hidePayload, true);
        await createResponse({
            systemPrompt: 'System', userPrompt: 'User', model: null, temperature: 0, config: null,
        });
        assert.equal(globalThis.__openAiRequest.body.temperature, 0);
        assert.deepEqual(globalThis.__openAiRequest.body.reasoning, {effort: 'none'});
        await createResponse({
            systemPrompt: 'System', userPrompt: 'User', model: 'gpt-5.4-mini', temperature: 0, config: null,
        });
        assert.equal(globalThis.__openAiRequest.body.model, 'gpt-5.4-mini');
        assert.equal(globalThis.__openAiRequest.body.temperature, 0);
        assert.equal(Object.hasOwn(globalThis.__openAiRequest.body, 'reasoning'), false);
        for (const config of [null, {}, {max_output_tokens: 0}, {max_output_tokens: '300'}]) {
            await createResponse({
                systemPrompt: 'System', userPrompt: 'User', model: null, temperature: null,
                config: storedOpenAiConfigSchema.parse(config),
            });
            assert.equal(Object.hasOwn(globalThis.__openAiRequest.body, 'max_output_tokens'), false);
            assert.deepEqual(globalThis.__openAiRequest.body.reasoning, {effort: 'none'});
            assert.equal(Object.hasOwn(globalThis.__openAiRequest.body, 'temperature'), false);
            assert.equal(Object.hasOwn(globalThis.__openAiRequest.body, 'tools'), false);
        }
    } finally {
        delete globalThis.__openAiRequest;
    }
});
