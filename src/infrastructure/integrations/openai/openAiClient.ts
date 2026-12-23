import {POLLING} from '#app/app/config/constants.js';
import {OPENAI_API_KEY, OPENAI_PROJECT_ID} from '#app/app/config/env.js';
import {OpenAIError} from '#app/shared/errors/index.js';
import {httpRequest} from '#app/shared/http/httpClient.js';
import {log} from '#app/shared/logging/index.js';
import {
    OpenAiResponseDetails,
    OpenAiReasoningEffort,
    type OpenAiCreateResponseInput,
    type OpenAiReasoningConfig,
    type OpenAiTextFormat,
    DEFAULT_MODEL,
} from '#app/shared/types/openai.js';
import {pollUntil} from '#app/shared/utils/poller.js';

const OPEN_AI_API_LABEL = 'OPEN-AI';
const OPEN_AI_BASE_URL = 'https://api.openai.com/v1';
const OPEN_AI_API_HEADERS: Record<string, string> = {
    authorization: `Bearer ${OPENAI_API_KEY}`,
    'Content-Type': 'application/json',
    ...(OPENAI_PROJECT_ID ? {'OpenAI-Project': OPENAI_PROJECT_ID} : {}),
};

export const openAiClient = {
    createResponse,
    waitForResponse,
    getResponse,
};

type OpenAiInputPart =
    | {type: 'input_text'; text: string}
    | {type: 'input_image'; image_url: string; detail: 'auto'};

function buildUserContent(request: OpenAiCreateResponseInput): string | OpenAiInputPart[] {
    return request.imageDataUrl ? [
        {type: 'input_text', text: request.userPrompt},
        {type: 'input_image', image_url: request.imageDataUrl, detail: 'auto'},
    ] : request.userPrompt;
}

interface OpenAiResponseCreatePayload {
    model: string;
    store: boolean;
    background: boolean;
    max_output_tokens?: number;
    temperature?: number;
    input: Array<{role: 'system' | 'user'; content: string | OpenAiInputPart[]}>;
    text: OpenAiTextFormat | null;
    reasoning?: OpenAiReasoningConfig;
    tools?: Array<{type: 'file_search'; vector_store_ids: string[]}>;
}

export async function createResponse(request: OpenAiCreateResponseInput): Promise<OpenAiResponseDetails> {
    const background = request.background ?? false;
    const store = background; // Background responses must be stored so they can be polled.
    const vectorStoreIds = request.vectorStoreIds ?? [];
    const model = request.model ?? DEFAULT_MODEL;
    const reasoning = request.config?.reasoning
        ?? (model === DEFAULT_MODEL ? {effort: OpenAiReasoningEffort.None} : undefined);
    const allowsTemperature = model !== DEFAULT_MODEL || reasoning?.effort === OpenAiReasoningEffort.None;

    const body: OpenAiResponseCreatePayload = {
        model,
        store,
        background,
        input: [
            {role: 'system', content: request.systemPrompt},
            {role: 'user', content: buildUserContent(request)},
        ],
        text: request.config?.textFormat ?? null,
        temperature: allowsTemperature ? request.temperature ?? undefined : undefined,
        max_output_tokens: request.config?.maxOutputTokens,
        reasoning,
        tools: vectorStoreIds.length > 0
            ? [{type: 'file_search', vector_store_ids: vectorStoreIds}]
            : undefined,
    };

    const response = await httpRequest<OpenAiResponseDetails, OpenAiResponseCreatePayload>({
        method: 'POST',
        path: '/responses',
        endpointUrl: OPEN_AI_BASE_URL,
        headers: OPEN_AI_API_HEADERS,
        body,
        label: `${OPEN_AI_API_LABEL}:responses`,
        errorClass: OpenAIError,
        hidePayload: true,
    });

    return new OpenAiResponseDetails(response);
}

export async function waitForResponse(responseId: string): Promise<boolean> {
    return pollUntil(
        async () => {
            const response = await getResponse(responseId);
            log(`Run status: ${response.status}, incomplete_details: ${JSON.stringify(response.incomplete_details)}`);

            if (response.status === 'completed') {
                return true;
            }

            if (response.status === 'requires_action' && response.required_action?.type === 'submit_tool_outputs') {
                throw new OpenAIError('submit_tool_outputs is not implemented');
            }

            return false;
        },
        POLLING.DELAY_MS,
        POLLING.MAX_RETRIES,
    );
}

export async function getResponse(responseId: string): Promise<OpenAiResponseDetails> {
    const response = await httpRequest<OpenAiResponseDetails>({
        method: 'GET',
        path: `/responses/${responseId}`,
        endpointUrl: OPEN_AI_BASE_URL,
        headers: OPEN_AI_API_HEADERS,
        label: OPEN_AI_API_LABEL,
        errorClass: OpenAIError,
        hidePayload: true,
    });

    return new OpenAiResponseDetails(response);
}
