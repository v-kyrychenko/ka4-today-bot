import {z} from 'zod';
import type {OpenAiConfig} from '#app/shared/types/openai.js';

export const promptTranslationsSchema = z.record(z.string(), z.string().optional().catch(undefined))
    .catch({})
    .transform((value) =>
        Object.fromEntries(Object.entries(value)
            .filter((entry): entry is [string, string] => entry[1] !== undefined)),
    );

export const promptVectorStoreIdsSchema = z.array(z.string().optional().catch(undefined))
    .catch([])
    .transform((value) => value.filter((item): item is string => item !== undefined));

export const promptTemperatureSchema = z.coerce.number().nullable().catch(null);

export class PromptDictSystem {
    id = 0;
    key = '';
    prompts: Record<string, string> = {};
    model: string | null = null;
    temperature: number | null = null;
    config: OpenAiConfig | null = null;

    constructor(init?: Partial<PromptDictSystem>) {
        Object.assign(this, init);
        this.prompts = init?.prompts ?? {};
    }
}

export class PromptDict {
    id = 0;
    key = '';
    prompts: Record<string, string> = {};
    vectorStoreIds: string[] = [];
    systemPrompt: PromptDictSystem | null = null;
    model: string | null = null;
    temperature: number | null = null;
    config: OpenAiConfig | null = null;

    constructor(init?: Partial<PromptDict>) {
        Object.assign(this, init);
        this.prompts = init?.prompts ?? {};
        this.vectorStoreIds = init?.vectorStoreIds ?? [];
        this.systemPrompt = init?.systemPrompt ? new PromptDictSystem(init.systemPrompt) : null;
    }
}
