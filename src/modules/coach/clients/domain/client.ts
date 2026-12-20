import {z} from 'zod';
import {ClientStatus} from '#app/shared/domain/clientStatus.js';

export {ClientStatus};

export enum ClientGender {
    Male = 'male',
    Female = 'female',
    Other = 'other',
}

export enum ClientFitnessLevel {
    Beginner = 'beginner',
    Intermediate = 'intermediate',
    Advanced = 'advanced',
}

export const CLIENT_STATUS_ACTIVE = ClientStatus.Active;
export const CLIENT_STATUS_ONLINE = ClientStatus.Online;
export const CLIENT_STATUS_INACTIVE = ClientStatus.Inactive;

export const CLIENT_STATUSES = [CLIENT_STATUS_ACTIVE, CLIENT_STATUS_ONLINE, CLIENT_STATUS_INACTIVE] as const;

export const clientStatusSchema = z.string().trim().pipe(z.enum(ClientStatus));

const clientProfileSchema = z.strictObject({
    firstName: z.string().trim().min(1).max(60),
    lastName: z.string().trim().min(1).max(60),
    status: clientStatusSchema.optional(),
    birthday: z.string().trim().pipe(z.iso.date()).nullable().optional(),
    goals: z.string().nullable().optional(),
    notes: z.string().nullable().optional(),
    gender: z.string().trim().pipe(z.enum(ClientGender)).optional(),
    phone: z.string().trim().min(1).max(50),
    height: z.number().min(50).max(250).nullable().optional(),
    fitnessLevel: z.enum(ClientFitnessLevel).nullable().optional(),
});

export const clientCreateSchema = clientProfileSchema.extend({
    key: z.uuid().optional(),
    initialWeight: z.number().min(1).max(500).multipleOf(0.1).nullable().optional(),
});

export const clientUpdateSchema = clientProfileSchema.partial().refine((input) => Object.keys(input).length > 0, {
    message: 'Request body must include at least one updatable field',
});

export type ClientCreateInput = z.infer<typeof clientCreateSchema>;
export type ClientUpdateInput = z.infer<typeof clientUpdateSchema>;

export interface ClientItem {
    id: number;
    readonly key: string;
    coachId: number;
    firstName: string;
    lastName: string;
    status: ClientStatus;
    height: number | null;
    birthday: string | null;
    createdAt: string;
    gender: string;
    phone: string | null;
    fitnessLevel: string | null;
    lastActivity?: string | null;
    goals?: string | null;
    notes?: string | null;
}

export type ClientSummary = Pick<ClientItem, 'id' | 'coachId' | 'firstName' | 'lastName' | 'status'>;

export interface ClientListRequest {
    coachId: number;
    page: number;
    size: number;
}

export interface ClientListResult {
    items: ClientItem[];
    total: number;
}
