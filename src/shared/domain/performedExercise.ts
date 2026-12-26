import {z} from 'zod';
import {plannedExerciseSchema} from './plannedExercise.js';

export const performedExerciseSchema = plannedExerciseSchema.omit({position: true}).extend({
    sets: z.number().int().nonnegative().max(2_147_483_647),
    reps: z.number().int().nonnegative().max(2_147_483_647),
});

export type PerformedExercise = z.infer<typeof performedExerciseSchema>;
