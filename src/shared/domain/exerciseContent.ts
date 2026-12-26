import {z} from 'zod';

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

export interface ExerciseContent {
    readonly name: string;
    readonly instructions: string[];
    readonly images: string[];
    readonly videoUrl: string | null;
}
