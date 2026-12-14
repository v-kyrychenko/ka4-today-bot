import {DEFAULT_LANG} from '#app/app/config/constants.js';
import {openAiClient} from '#app/infrastructure/integrations/openai/openAiClient.js';
import {BadRequestError, OpenAIError} from '#app/shared/errors/index.js';
import type {OpenAiCreateResponseInput, OpenAiResponseDetails} from '#app/shared/types/openai.js';
import {dictPromptRepository} from '#app/modules/telegram/repository/dictPromptRepository.js';
import {log} from '#app/shared/logging/index.js';
import type {PromptDict} from './prompt.js';

export const promptReplyService = {
    fetchOpenAiReply,
};

export const openAiService = promptReplyService;

type TemplateVariableValue = unknown;

export interface FetchOpenAiReplyRequest {
    lang?: string | null;
    promptRef: string;
    variables?: Record<string, TemplateVariableValue>;
    background?: boolean;
}

interface PromptTemplates {
    systemPrompt: string;
    userPrompt: string;
}

export async function fetchOpenAiReply(request: FetchOpenAiReplyRequest): Promise<string> {
    const promptLang = normalizeLang(request.lang ?? DEFAULT_LANG);
    const prompt = await dictPromptRepository.getPromptByKey(request.promptRef);
    const templates = resolvePromptTemplates(prompt, promptLang);

    log(`Fetched prompt: ${prompt.key}, system prompt: ${prompt.systemPrompt?.key}`);

    const systemPrompt = renderPromptTemplate(templates.systemPrompt, request.variables);
    const userPrompt = renderPromptTemplate(templates.userPrompt, request.variables);

    return runOpenAiReply(systemPrompt, userPrompt, prompt, request.background);
}

function resolvePromptTemplates(prompt: PromptDict, lang: string): PromptTemplates {
    const systemPromptDict = prompt.systemPrompt;

    if (!systemPromptDict) {
        throw new BadRequestError(`Prompt '${prompt.key}' has no systemPromptRef configuration`);
    }

    const systemPrompt = getLocalizedPrompt(systemPromptDict.prompts, lang);
    const userPrompt = getLocalizedPrompt(prompt.prompts, lang);

    if (systemPrompt == null) {
        throw new BadRequestError(`Prompt '${systemPromptDict.key}' has no translation for language '${lang}'.`);
    }

    if (userPrompt == null) {
        throw new BadRequestError(`Prompt '${prompt.key}' has no translation for language '${lang}'.`);
    }

    return {systemPrompt, userPrompt};
}

function getLocalizedPrompt(prompts: PromptDict['prompts'], lang: string) {
    if (lang === 'uk' || lang === 'ua') {
        return prompts.uk ?? prompts.ua;
    }

    return prompts[lang];
}

async function runOpenAiReply(
    systemPrompt: string,
    userPrompt: string,
    dictPrompt: PromptDict,
    background?: boolean,
): Promise<string> {
    const response = await openAiClient.createResponse(
        buildOpenAiCreateResponseInput(systemPrompt, userPrompt, dictPrompt, background),
    );

    if (response.status === 'completed') {
        return extractAssistantReply(response);
    }

    if (response.status === 'requires_action' && response.required_action?.type === 'submit_tool_outputs') {
        throw new OpenAIError('submit_tool_outputs is not implemented');
    }

    if (!shouldWaitForResponse(response)) {
        throw new OpenAIError(`Run ${response.id} finished with status ${response.status}`);
    }

    const completed = await openAiClient.waitForResponse(response.id);

    if (!completed) {
        throw new OpenAIError(`Run ${response.id} did not complete successfully`);
    }

    const messages = await openAiClient.getResponse(response.id);

    return extractAssistantReply(messages);
}

function buildOpenAiCreateResponseInput(
    systemPrompt: string,
    userPrompt: string,
    dictPrompt: PromptDict,
    background?: boolean,
): OpenAiCreateResponseInput {
    return {
        systemPrompt,
        userPrompt,
        vectorStoreIds: dictPrompt.vectorStoreIds,
        model: resolvePromptSetting(dictPrompt.model, dictPrompt.systemPrompt?.model ?? null),
        temperature: resolvePromptSetting(dictPrompt.temperature, dictPrompt.systemPrompt?.temperature ?? null),
        config: resolvePromptSetting(dictPrompt.config, dictPrompt.systemPrompt?.config ?? null),
        background: background ?? false,
    };
}

function shouldWaitForResponse(response: OpenAiResponseDetails): boolean {
    return response.background && (response.status === 'queued' || response.status === 'in_progress');
}

function resolvePromptSetting<T>(value: T | null, fallback: T | null): T | null {
    return value ?? fallback ?? null;
}

function extractAssistantReply(messages: OpenAiResponseDetails): string {
    if (!Array.isArray(messages.output)) {
        throw new OpenAIError('Invalid messages format: expected output[] array');
    }

    const assistantMessages = messages.output.filter((message) => message.role === 'assistant')
        .sort((left, right) => right.created_at - left.created_at);

    if (!assistantMessages.length) {
        throw new OpenAIError('No assistant messages found in thread');
    }

    const last = assistantMessages[0];
    const textPart = last.content.find(
        (
            part,
        ): part is {
            type: 'output_text';
            text: string;
        } => part.type === 'output_text' && typeof part.text === 'string',
    );

    if (!textPart) {
        throw new OpenAIError('Assistant message does not contain valid text content');
    }

    return textPart.text;
}

function renderPromptTemplate(template: string, variables: Record<string, TemplateVariableValue> = {}): string {
    if (!template) {
        return template;
    }

    return Object.entries(variables)
        .reduce((output, [key, value]) => {
            const stringValue = formatValue(value);

            return output.split(`\${${key}}`)
                .join(stringValue);
        }, template);
}

function formatValue(value: TemplateVariableValue): string {
    if (value == null) {
        return '';
    }

    if (Array.isArray(value)) {
        return value.map((item) => String(item ?? ''))
            .join(', ');
    }

    if (isPlainObject(value)) {
        return Object.entries(value)
            .map(([key, nested]) => `${key}: ${formatNested(nested)}`)
            .join(', ');
    }

    if (typeof value === 'object') {
        return JSON.stringify(value);
    }

    // Only string/number/boolean/bigint/symbol/function remain here, all with safe custom toString.
    // eslint-disable-next-line @typescript-eslint/no-base-to-string
    return String(value);
}

function formatNested(value: unknown): string {
    if (value == null) {
        return '';
    }

    if (Array.isArray(value)) {
        return value.map((item) => String(item ?? ''))
            .join(', ');
    }

    if (isPlainObject(value)) {
        return JSON.stringify(value);
    }

    if (typeof value === 'object') {
        return JSON.stringify(value);
    }

    // Only string/number/boolean/bigint/symbol/function remain here, all with safe custom toString.
    // eslint-disable-next-line @typescript-eslint/no-base-to-string
    return String(value);
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function normalizeLang(lang: string | null | undefined): string {
    const normalized = (lang || DEFAULT_LANG).trim()
        .toLowerCase();

    return normalized === 'uk' ? 'ua' : normalized;
}
