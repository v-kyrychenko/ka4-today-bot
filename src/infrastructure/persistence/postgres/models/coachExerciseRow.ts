import {z} from 'zod';
import {dictExerciseRowSchema, rankedDictExerciseRowSchema} from './exerciseRow.js';

export const coachExerciseRowSchema = dictExerciseRowSchema.omit({key: true}).extend({
    coach_id: dictExerciseRowSchema.shape.id,
    system_exercise_id: dictExerciseRowSchema.shape.id.nullable(),
    images: z.array(z.string()).nullable(),
    video_url: z.string().nullable(),
});

export const rankedCoachExerciseRowSchema = coachExerciseRowSchema.extend({
    score: rankedDictExerciseRowSchema.shape.score,
    total_count: rankedDictExerciseRowSchema.shape.total_count,
});

export type CoachExerciseRow = z.infer<typeof coachExerciseRowSchema>;
export type RankedCoachExerciseRow = z.infer<typeof rankedCoachExerciseRowSchema>;
