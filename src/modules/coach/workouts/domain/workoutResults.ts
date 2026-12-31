import {z} from 'zod';
import {performedExerciseSchema} from '#app/shared/domain/performedExercise.js';
import {plannedExerciseSchema} from '#app/shared/domain/plannedExercise.js';
import {hasUniqueExercisePositions} from './workoutExerciseInput.js';
import type {WorkoutSessionStatus} from './workoutSession.js';

const positionedPerformedExerciseSchema = performedExerciseSchema.extend({
    position: plannedExerciseSchema.shape.position,
});

export const workoutResultsInputSchema = z.strictObject({
    coachNotes: performedExerciseSchema.shape.coachNotes,
    exercises: z.array(positionedPerformedExerciseSchema).refine(hasUniqueExercisePositions, {
        message: 'Exercise positions must be unique',
    }),
});

export interface WorkoutResults {
    readonly workoutId: number;
    readonly status: WorkoutSessionStatus.Completed;
    readonly coachNotes: string | null;
    readonly performed: readonly z.infer<typeof positionedPerformedExerciseSchema>[];
}

export interface SaveWorkoutResultsRequest {
    readonly coachId: number;
    readonly workoutId: number;
    readonly input: z.infer<typeof workoutResultsInputSchema>;
}
