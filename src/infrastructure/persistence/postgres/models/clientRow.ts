export interface ClientRow {
    id: number;
    key: string;
    coach_id: number;
    first_name: string;
    last_name: string;
    status: string;
    height: number | null;
    birthday: string | null;
    created_at: string;
    last_activity: string | null;
    goals: string | null;
    notes: string | null;
    gender: string;
    phone: string | null;
    fitness_level: string | null;
}
