import {z} from 'zod';

export enum ClientStatus {
    Active = 'ACTIVE',
    Online = 'ONLINE',
    Inactive = 'INACTIVE',
}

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

export const clientCreateSchema = z.strictObject({
    firstName: z.string().trim().min(1).max(60),
    lastName: z.string().trim().min(1).max(60),
    status: z.string().trim().pipe(z.enum(ClientStatus)),
    lang: z.string().trim().min(1).max(10),
    birthday: z.string().trim().pipe(z.iso.date()),
    goals: z.string().nullable().optional(),
    notes: z.string().nullable().optional(),
    gender: z.string().trim().pipe(z.enum(ClientGender)).optional(),
    phone: z.string().max(50).nullable().optional(),
    fitnessLevel: z.enum(ClientFitnessLevel).nullable().optional(),
});

export const clientUpdateSchema = clientCreateSchema.partial().refine((input) => Object.keys(input).length > 0, {
    message: 'Request body must include at least one updatable field',
});

export type ClientCreateInput = z.infer<typeof clientCreateSchema>;
export type ClientUpdateInput = z.infer<typeof clientUpdateSchema>;

export class ClientItem {
    id = 0;
    coachId = 0;
    firstName = '';
    lastName = '';
    status: ClientStatus = CLIENT_STATUS_ACTIVE;
    lang = '';
    birthday = '';
    createdAt = '';
    lastActivity?: string | null;
    goals?: string | null;
    notes?: string | null;
    gender = 'UNKNOWN';
    phone: string | null = null;
    fitnessLevel: string | null = null;

    constructor(init?: Partial<ClientItem>) {
        Object.assign(this, init);
    }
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
