import {z} from 'zod';
import {WorkoutSessionStatus} from './workoutSession.js';

const positiveIdSchema = z.number().int().positive().max(Number.MAX_SAFE_INTEGER);
const positiveIntegerSchema = z.number().int().positive().max(2_147_483_647);
const coachNotesSchema = z.string().nullable().default(null);

export const plannedExerciseInputSchema = z.strictObject({
    id: positiveIdSchema,
    position: positiveIntegerSchema,
    sets: positiveIntegerSchema,
    reps: positiveIntegerSchema,
    weight: z.number().nonnegative().nullable().default(null),
    coachNotes: coachNotesSchema,
});

export const workoutPlanInputSchema = z.strictObject({
    coachNotes: coachNotesSchema,
    exercises: z.array(plannedExerciseInputSchema).min(1)
        .refine((exercises) => new Set(exercises.map((exercise) => exercise.position)).size === exercises.length, {
            message: 'Exercise positions must be unique',
        }),
});

export const workoutPlanSchema = workoutPlanInputSchema.extend({
    workoutId: positiveIdSchema,
    status: z.literal(WorkoutSessionStatus.Planned),
});

export type PlannedExerciseInput = z.infer<typeof plannedExerciseInputSchema>;
export type WorkoutPlanInput = z.infer<typeof workoutPlanInputSchema>;
export type WorkoutPlan = z.infer<typeof workoutPlanSchema>;

export interface SaveWorkoutPlanRequest {
    readonly coachId: number;
    readonly workoutId: number;
    readonly input: WorkoutPlanInput;
}
