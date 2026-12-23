import {z} from 'zod';

export const DEFAULT_MODEL = 'gpt-4o-mini';

export type OpenAiResponseStatus = 'queued' | 'in_progress' | 'completed' | 'requires_action' | 'failed' | 'cancelled';

export interface OpenAiRequiredAction {
    type: string;
}

export enum OpenAiReasoningEffort {
    None = 'none',
    Minimal = 'minimal',
    Low = 'low',
    Medium = 'medium',
    High = 'high',
}

export const openAiTextFormatSchema = z.object({format: z.record(z.string(), z.unknown())});
export const openAiReasoningSchema = z.object({effort: z.enum(OpenAiReasoningEffort)});
export const storedOpenAiConfigSchema = z.object({
    text: openAiTextFormatSchema.nullable().catch(null),
    reasoning: openAiReasoningSchema.nullable().catch(null),
    max_output_tokens: z.number().int().positive().max(Number.MAX_SAFE_INTEGER).optional().catch(undefined),
})
    .transform((value) => ({
        textFormat: value.text,
        reasoning: value.reasoning,
        ...(value.max_output_tokens === undefined ? {} : {maxOutputTokens: value.max_output_tokens}),
    }))
    .nullable()
    .catch(null);

export type OpenAiTextFormat = z.infer<typeof openAiTextFormatSchema>;
export type OpenAiReasoningConfig = z.infer<typeof openAiReasoningSchema>;
export type OpenAiConfig = NonNullable<z.infer<typeof storedOpenAiConfigSchema>>;

export interface OpenAiCreateResponseInput {
    systemPrompt: string;
    userPrompt: string;
    imageDataUrl?: string;
    vectorStoreIds?: string[];
    model: string | null;
    temperature: number | null;
    config: OpenAiConfig | null;
    background?: boolean;
}

export interface OpenAiOutputTextPart {
    type: 'output_text';
    text: string;
}

export interface OpenAiOutputPart {
    type: string;
    text?: string;
}

export class OpenAiOutputMessage {
    role = '';
    created_at = 0;
    content: Array<OpenAiOutputPart | OpenAiOutputTextPart> = [];

    constructor(init?: Partial<OpenAiOutputMessage>) {
        Object.assign(this, init);
        this.content = init?.content ?? [];
    }
}

export class OpenAiResponseDetails {
    id = '';
    status: OpenAiResponseStatus = 'in_progress';
    background = false;
    output: OpenAiOutputMessage[] = [];
    required_action?: OpenAiRequiredAction;
    incomplete_details?: object;

    constructor(init?: Partial<OpenAiResponseDetails>) {
        Object.assign(this, init);
        this.output = (init?.output ?? []).map((item) => new OpenAiOutputMessage(item));
    }
}
