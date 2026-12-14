import {z} from 'zod';
import {plannedExerciseSchema, positiveIdSchema} from '#app/shared/domain/plannedExercise.js';
import {WorkoutSessionStatus} from './workoutSession.js';

export const plannedExerciseInputSchema = plannedExerciseSchema;

export const workoutPlanInputSchema = z.strictObject({
    coachNotes: plannedExerciseSchema.shape.coachNotes,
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
