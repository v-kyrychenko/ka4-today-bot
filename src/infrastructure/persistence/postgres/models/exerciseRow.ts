import {z} from 'zod';
import {
    localizedExerciseInstructionsSchema,
    localizedExerciseNameSchema,
} from '#app/modules/coach/exercise/domain/exercise.js';

const databaseNumberSchema = z.union([z.string().trim().min(1), z.number()]).transform(Number).pipe(z.number().finite());
const databaseIdSchema = databaseNumberSchema.pipe(z.number().int().positive().max(Number.MAX_SAFE_INTEGER));

export const dictExerciseRowSchema = z.object({
    id: databaseIdSchema,
    name: localizedExerciseNameSchema,
    key: z.string(),
    level: z.string(),
    category: z.string(),
    force: z.string(),
    mechanic: z.string(),
    equipment: z.string().nullable(),
    primary_muscles: z.array(z.string()),
    secondary_muscles: z.array(z.string()).nullable(),
    instructions: localizedExerciseInstructionsSchema,
    images: z.array(z.string()),
});

export const rankedDictExerciseRowSchema = dictExerciseRowSchema.extend({
    score: databaseNumberSchema,
    total_count: databaseNumberSchema.pipe(z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER)),
});

export type DictExerciseRow = z.infer<typeof dictExerciseRowSchema>;
export type RankedDictExerciseRow = z.infer<typeof rankedDictExerciseRowSchema>;
