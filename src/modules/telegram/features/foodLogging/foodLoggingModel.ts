import {z} from 'zod';

export const FOOD_LOGGING_TYPE = 'FOOD_LOGGING';
export const WAITING_PHOTO = 'WAITING_PHOTO';
export const WAITING_CONFIRMATION = 'WAITING_CONFIRMATION';

const nutrients = {
    calories: z.number().int().min(0).max(20_000),
    protein: z.number().int().min(0).max(2_000),
    fat: z.number().int().min(0).max(2_000),
    carbohydrates: z.number().int().min(0).max(2_000),
};

export const foodEstimateSchema = z.object({
    description: z.string().trim().min(1).max(600),
    ...nutrients,
});

export const foodAnalysisSchema = z.object({
    recognized: z.boolean(),
    description: z.string().max(600),
    ...nutrients,
});

export const foodDraftSchema = foodEstimateSchema.extend({
    clientId: z.number().int().positive(),
    messageId: z.number().int().positive(),
    loggedAt: z.string().min(1),
    comment: z.string().max(4096).nullable().default(null),
});

export type FoodDraft = z.infer<typeof foodDraftSchema>;
export type FoodEstimate = z.infer<typeof foodEstimateSchema>;
