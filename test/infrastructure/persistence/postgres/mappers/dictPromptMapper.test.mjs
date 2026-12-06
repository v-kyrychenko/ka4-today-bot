import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {loadSourceModule} from '../../../../helpers/loadSourceModule.mjs';

const {dictPromptMapper} = await loadSourceModule(
    'src/infrastructure/persistence/postgres/mappers/dictPromptMapper.ts',
);
const baseRow = {
    id: 1,
    key: 'test',
    prompt: {en: 'Hello', uk: 'Вітаю'},
    vector_store_ids: '["vs_1"]',
    model: 'test-model',
    temperature: '0.5',
    config: null,
};

test('prompt mapping preserves valid settings while filtering invalid translations and vector IDs', () => {
    const result = dictPromptMapper.toAppModel(
        {
            ...baseRow,
            prompt: {en: 'Hello', uk: 'Вітаю', invalid: 42},
            vector_store_ids: '["vs_1",42,null,"vs_2"]',
            config: {text: {format: {type: 'json_object', extra: true}}, reasoning: {effort: 'high'}},
        },
        null,
    );
    assert.deepEqual(result.prompts, {en: 'Hello', uk: 'Вітаю'});
    assert.deepEqual(result.vectorStoreIds, ['vs_1', 'vs_2']);
    assert.equal(result.temperature, 0.5);
    assert.deepEqual(result.config, {
        textFormat: {format: {type: 'json_object', extra: true}},
        reasoning: {effort: 'high'},
    });
});

test('prompt mapping keeps per-field fallbacks for malformed persisted JSON', () => {
    const result = dictPromptMapper.toAppModel(
        {
            ...baseRow,
            prompt: [],
            vector_store_ids: 'not JSON',
            temperature: 'invalid',
            config: {text: {format: {type: 'json_object'}}, reasoning: {effort: 'unsupported'}},
        },
        null,
    );
    assert.deepEqual(result.prompts, {});
    assert.deepEqual(result.vectorStoreIds, []);
    assert.equal(result.temperature, null);
    assert.deepEqual(result.config, {textFormat: {format: {type: 'json_object'}}, reasoning: null});
    assert.equal(dictPromptMapper.toSystemPromptModel({...baseRow, temperature: null, config: []}).config, null);
    assert.equal(dictPromptMapper.toSystemPromptModel({...baseRow, temperature: null}).temperature, null);
});
