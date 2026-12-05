import {z} from 'zod';

export enum WorkoutDayOfWeek {
    Monday = 'MON',
    Tuesday = 'TUE',
    Wednesday = 'WED',
    Thursday = 'THU',
    Friday = 'FRI',
    Saturday = 'SAT',
    Sunday = 'SUN',
}

export const workoutScheduleInputSchema = z.strictObject({
    dayOfWeek: z.enum(WorkoutDayOfWeek),
    startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Must be a valid time in HH:mm format'),
    tags: z.array(z.string().refine((tag) => tag.trim().length > 0, 'Tag must not be blank')),
});

export type WorkoutScheduleInput = z.infer<typeof workoutScheduleInputSchema>;

export const workoutScheduleSchema = workoutScheduleInputSchema.extend({
    id: z.number().int().positive(),
    clientId: z.number().int().positive(),
});

export type WorkoutSchedule = z.infer<typeof workoutScheduleSchema>;

export interface SaveWorkoutScheduleRequest {
    coachId: number;
    clientId: number;
    input: WorkoutScheduleInput;
}
