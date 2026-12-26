import {z} from 'zod';

export enum WorkoutSessionStatus {
    New = 'NEW',
    Planned = 'PLANNED',
    InProgress = 'IN_PROGRESS',
    Pending = 'PENDING',
    Completed = 'COMPLETED',
    Cancelled = 'CANCELLED',
}

export const workoutSessionStatusSchema = z.enum(WorkoutSessionStatus);
