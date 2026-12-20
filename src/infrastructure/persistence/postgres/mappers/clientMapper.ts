import {
    clientStatusSchema,
    ClientStatus,
    type ClientItem,
    type ClientSummary,
    type ClientCreateInput,
    type ClientUpdateInput,
} from '#app/modules/coach/clients/domain/client.js';
import type {ClientRow} from '#app/infrastructure/persistence/postgres/models/clientRow.js';

export interface ClientCreateRow {
    key?: string;
    coach_id: number;
    first_name: string;
    last_name: string;
    status: ClientStatus;
    height: number | null;
    birthday: string | null;
    created_at: string;
    goals: string | null;
    notes: string | null;
    gender: string;
    phone: string | null;
    fitness_level: string | null;
}

export interface ClientUpdateRow {
    first_name?: string;
    last_name?: string;
    status?: ClientStatus;
    height?: number | null;
    birthday?: string | null;
    goals?: string | null;
    notes?: string | null;
    gender?: string;
    phone?: string | null;
    fitness_level?: string | null;
}

export const clientMapper = {
    toAppModel,
    toSummary,
    toCreateRow,
    toUpdateRow,
};

function toSummary(row: ClientRow): ClientSummary {
    return {
        id: row.id,
        coachId: row.coach_id,
        firstName: row.first_name,
        lastName: row.last_name,
        status: clientStatusSchema.parse(row.status),
    };
}

export function toAppModel(row: ClientRow): ClientItem {
    return {
        id: row.id,
        key: row.key,
        coachId: row.coach_id,
        firstName: row.first_name,
        lastName: row.last_name,
        status: clientStatusSchema.parse(row.status),
        height: row.height,
        birthday: row.birthday,
        createdAt: toIsoTimestamp(row.created_at),
        gender: row.gender,
        phone: row.phone,
        fitnessLevel: row.fitness_level,
        lastActivity: row.last_activity === null ? null : toIsoTimestamp(row.last_activity),
        goals: row.goals,
        notes: row.notes,
    };
}

function toIsoTimestamp(value: string): string {
    // PostgreSQL timestamp columns omit the timezone; client timestamps are stored in UTC.
    return new Date(`${value.replace(' ', 'T')}Z`)
        .toISOString();
}

export function toCreateRow(input: ClientCreateInput, coachId: number, createdAt: string): ClientCreateRow {
    return {
        key: input.key,
        coach_id: coachId,
        first_name: input.firstName,
        last_name: input.lastName,
        status: input.status ?? ClientStatus.Active,
        height: input.height ?? null,
        birthday: input.birthday ?? null,
        created_at: createdAt,
        goals: input.goals ?? null,
        notes: input.notes ?? null,
        gender: input.gender ?? 'UNKNOWN',
        phone: input.phone,
        fitness_level: input.fitnessLevel ?? null,
    };
}

export function toUpdateRow(input: ClientUpdateInput): ClientUpdateRow {
    const update: ClientUpdateRow = {};

    if (input.firstName !== undefined) {
        update.first_name = input.firstName;
    }

    if (input.lastName !== undefined) {
        update.last_name = input.lastName;
    }

    if (input.status !== undefined) {
        update.status = input.status;
    }

    if (input.height !== undefined) {
        update.height = input.height;
    }

    if (input.birthday !== undefined) {
        update.birthday = input.birthday;
    }

    if (input.goals !== undefined) {
        update.goals = input.goals;
    }

    if (input.notes !== undefined) {
        update.notes = input.notes;
    }

    if (input.gender !== undefined) {
        update.gender = input.gender;
    }

    if (input.phone !== undefined) {
        update.phone = input.phone;
    }

    if (input.fitnessLevel !== undefined) {
        update.fitness_level = input.fitnessLevel;
    }

    return update;
}
