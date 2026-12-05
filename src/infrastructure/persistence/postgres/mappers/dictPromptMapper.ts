import {
    PromptDict,
    PromptDictSystem,
    promptTemperatureSchema,
    promptTranslationsSchema,
    promptVectorStoreIdsSchema,
} from '#app/modules/telegram/features/prompts/prompt.js';
import {storedOpenAiConfigSchema} from '#app/shared/types/openai.js';
import type {DictPromptRow} from '#app/infrastructure/persistence/postgres/models/dictPromptRow.js';

export const dictPromptMapper = {
    toAppModel,
    toSystemPromptModel,
};

export function toAppModel(row: DictPromptRow, systemPrompt: PromptDictSystem | null): PromptDict {
    return new PromptDict({
        id: row.id,
        key: row.key,
        prompts: promptTranslationsSchema.parse(row.prompt),
        vectorStoreIds: toVectorStoreIds(row.vector_store_ids),
        model: row.model,
        temperature: promptTemperatureSchema.parse(row.temperature),
        config: storedOpenAiConfigSchema.parse(row.config),
        systemPrompt,
    });
}

export function toSystemPromptModel(row: DictPromptRow): PromptDictSystem {
    return new PromptDictSystem({
        id: row.id,
        key: row.key,
        prompts: promptTranslationsSchema.parse(row.prompt),
        model: row.model,
        temperature: promptTemperatureSchema.parse(row.temperature),
        config: storedOpenAiConfigSchema.parse(row.config),
    });
}

function toVectorStoreIds(value: string): string[] {
    try {
        return promptVectorStoreIdsSchema.parse(JSON.parse(value));
    } catch {
        return [];
    }
}
