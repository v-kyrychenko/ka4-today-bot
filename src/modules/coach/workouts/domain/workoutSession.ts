import {z} from 'zod';
import type {ClientSummary} from '#app/modules/coach/clients/domain/client.js';
import type {PaginationQuery} from '#app/shared/pagination/pageRequest.js';
import {WorkoutSessionStatus, workoutSessionStatusSchema} from '#app/shared/domain/workoutSessionStatus.js';
import type {PlannedExercise} from '#app/shared/domain/plannedExercise.js';
import type {ExerciseContent} from '#app/shared/domain/exerciseContent.js';

export {WorkoutSessionStatus, workoutSessionStatusSchema};

export const workoutSessionListQuerySchema = z.object({
    from: z.iso.date().optional(),
    to: z.iso.date().optional(),
    status: z.string()
        .transform((status) => status.split(',').map((entry) => entry.trim()))
        .pipe(z.array(workoutSessionStatusSchema).min(1))
        .transform((statuses) => [...new Set(statuses)])
        .optional(),
    clientId: z.string().regex(/^\d+$/)
        .transform(Number)
        .pipe(z.number().int().positive().max(Number.MAX_SAFE_INTEGER))
        .optional(),
    order: z.enum(['asc', 'desc']).default('asc'),
}).refine((query) => !query.from || !query.to || query.from <= query.to, {
    message: 'from must be on or before to',
});

export type WorkoutSessionListQuery = z.infer<typeof workoutSessionListQuerySchema>;

export const workoutSessionDetailsQuerySchema = z.object({
    lang: z.enum(['en', 'uk']).optional(),
});

export interface WorkoutSessionListRequest extends PaginationQuery {
    readonly coachId: number;
    readonly query: WorkoutSessionListQuery;
}

export interface WorkoutSessionListFilter extends PaginationQuery {
    readonly coachId: number;
    readonly clientId?: number;
    readonly statuses?: readonly WorkoutSessionStatus[];
    readonly order: WorkoutSessionListQuery['order'];
    readonly start?: string;
    readonly end?: string;
}

export interface WorkoutSession {
    readonly id: number;
    readonly workoutScheduleId: number | null;
    readonly coachId: number;
    readonly clientId: number;
    readonly scheduledAt: string;
    readonly status: WorkoutSessionStatus;
    readonly coachNotes: string | null;
    readonly tags: readonly string[];
}

export interface WorkoutSessionListItem extends WorkoutSession {
    readonly client: ClientSummary;
}

export interface WorkoutExerciseDetails extends Omit<PlannedExercise, 'id'> {
    readonly exercise: ExerciseContent & {readonly id: number};
}

export interface WorkoutSessionDetails extends WorkoutSessionListItem {
    readonly planed: readonly WorkoutExerciseDetails[];
    readonly performed: readonly WorkoutExerciseDetails[];
}

export interface WorkoutSessionListResult {
    readonly items: readonly WorkoutSessionListItem[];
    readonly total: number;
}

export const generatedWorkoutSessionSchema = z.object({
    workoutScheduleId: z.number().int().positive(),
    clientId: z.number().int().positive(),
    coachId: z.number().int().positive(),
    scheduledAt: z.string(),
    status: z.literal(WorkoutSessionStatus.New),
    tags: z.array(z.string()),
});

export type GeneratedWorkoutSession = z.infer<typeof generatedWorkoutSessionSchema>;
