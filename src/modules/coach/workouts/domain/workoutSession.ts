import {z} from 'zod';

export const workoutSessionStatusSchema = z.enum([
    'NEW',
    'PLANNED',
    'IN_PROGRESS',
    'PENDING',
    'COMPLETED',
    'CANCELLED',
]);

export type WorkoutSessionStatus = z.infer<typeof workoutSessionStatusSchema>;

export const generatedWorkoutSessionSchema = z.object({
    workoutScheduleId: z.number().int().positive(),
    clientId: z.number().int().positive(),
    coachId: z.number().int().positive(),
    scheduledAt: z.string(),
    status: z.literal('NEW'),
    tags: z.array(z.string()),
});

export type GeneratedWorkoutSession = z.infer<typeof generatedWorkoutSessionSchema>;
