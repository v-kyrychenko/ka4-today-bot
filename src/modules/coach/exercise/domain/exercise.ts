import {z} from 'zod';
import {paginationQuerySchema} from '#app/shared/pagination/pageRequest.js';
import type {ExerciseContent} from '#app/shared/domain/exerciseContent.js';

export const exerciseSearchQuerySchema = paginationQuerySchema.extend({
    q: z.string({error: "Query param 'q' is required"}).trim().min(1, {error: "Query param 'q' is required"}),
    lang: z.enum(['en', 'uk', 'ua']).optional(),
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

export interface DictionaryExerciseSearchRequest extends Pick<ExerciseSearchRequest, 'q' | 'lang'> {
    readonly page: number;
    readonly limit: number;
}

export interface CoachExerciseSearchRequest extends ExerciseSearchRequest {
    readonly coachId: number;
}

export interface CoachExerciseItem extends Omit<ExerciseItem, 'key' | keyof ExerciseContent>, ExerciseContent {
    readonly systemExerciseId: number | null;
}

export interface ExerciseSearchResult {
    items: CoachExerciseItem[];
    total: number;
}
