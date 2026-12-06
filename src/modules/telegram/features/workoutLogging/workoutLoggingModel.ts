import {z} from 'zod';

export const parsedWorkoutExerciseSchema = z.object({
    name: z.string(),
    reps: z.number(),
    sets: z.number(),
    weight: z.number().nullable(),
});

export const exerciseParseReplySchema = z.object({
    exerciseName: z.string().trim().min(1),
    reps: z.number(),
    sets: z.number(),
    weight: z.number().nullable().catch(null),
    weightRequired: z.unknown().optional().transform((value) => value === true),
    multipleExercises: z.unknown().optional().transform((value) => value === true),
});

export const workoutCandidateSchema = parsedWorkoutExerciseSchema.extend({
    exerciseId: z.number(),
    imageUrl: z.string().nullable(),
});

export const workoutLoggingDataSchema = z.looseObject({
    sessionId: z.number(),
    clientId: z.number(),
    retryUsed: z.boolean().optional(),
    pending: z.object({
        rawDescription: z.string(),
        parsedExercise: parsedWorkoutExerciseSchema,
        candidates: z.array(workoutCandidateSchema),
    })
        .nullable()
        .optional(),
});

export type ParsedWorkoutExercise = z.infer<typeof parsedWorkoutExerciseSchema>;
export type ExerciseParseReply = z.infer<typeof exerciseParseReplySchema>;
export type WorkoutCandidate = z.infer<typeof workoutCandidateSchema>;
export type WorkoutLoggingData = z.infer<typeof workoutLoggingDataSchema>;
export type PendingConfirmation = NonNullable<WorkoutLoggingData['pending']>;
