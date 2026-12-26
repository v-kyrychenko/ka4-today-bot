import {z} from 'zod';

export const positiveIdSchema = z.number().int().positive().max(Number.MAX_SAFE_INTEGER);
const positiveIntegerSchema = z.number().int().positive().max(2_147_483_647);
const coachNotesSchema = z.string().nullable().default(null);

export const plannedExerciseSchema = z.strictObject({
    id: positiveIdSchema,
    position: positiveIntegerSchema,
    sets: positiveIntegerSchema,
    reps: positiveIntegerSchema,
    weight: z.number().nonnegative().nullable().default(null),
    coachNotes: coachNotesSchema,
});

export type PlannedExercise = z.infer<typeof plannedExerciseSchema>;
