import {z} from 'zod';
import {PAGINATION_DEFAULT_LIMIT, PAGINATION_DEFAULT_PAGE, PAGINATION_MAX_LIMIT} from '#app/app/config/constants.js';
import {integerQuerySchema} from '#app/shared/http/apiModels.js';

export const localizedExerciseNameSchema = z.object({
    en: z.string().trim().min(1),
    uk: z.string().trim().min(1).optional(),
});

const instructionStepsSchema = z.union([
    z.array(z.string()),
    z.string().transform((text) => text.split(/\r?\n/).map((step) => step.trim()).filter(Boolean)),
]);

export const localizedExerciseInstructionsSchema = z.object({
    en: instructionStepsSchema,
    uk: instructionStepsSchema.optional(),
});

export type LocalizedExerciseName = z.infer<typeof localizedExerciseNameSchema>;
export type LocalizedExerciseInstructions = z.infer<typeof localizedExerciseInstructionsSchema>;

export const exerciseSearchQuerySchema = z.object({
    q: z.string({error: "Query param 'q' is required"}).trim().min(1, {error: "Query param 'q' is required"}),
    lang: z.enum(['en', 'uk', 'ua']).optional(),
    page: integerQuerySchema({
        defaultValue: PAGINATION_DEFAULT_PAGE,
        min: 1,
        max: Number.MAX_SAFE_INTEGER,
        name: 'page',
    }),
    limit: integerQuerySchema({
        defaultValue: PAGINATION_DEFAULT_LIMIT,
        min: 1,
        max: PAGINATION_MAX_LIMIT,
        name: 'limit',
    }),
});

export class ExerciseItem {
    id = 0;
    name = '';
    key = '';
    level = '';
    category = '';
    force = '';
    mechanic = '';
    equipment?: string | null;
    primaryMuscles: string[] = [];
    secondaryMuscles: string[] = [];
    instructions: string[] = [];
    images: string[] = [];

    constructor(init?: Partial<ExerciseItem>) {
        Object.assign(this, init);
        this.primaryMuscles = init?.primaryMuscles ?? [];
        this.secondaryMuscles = init?.secondaryMuscles ?? [];
        this.instructions = init?.instructions ?? [];
        this.images = init?.images ?? [];
    }
}

export type ExerciseSearchRequest = z.infer<typeof exerciseSearchQuerySchema>;

export interface ExerciseSearchResult {
    items: ExerciseItem[];
    total: number | null;
}
