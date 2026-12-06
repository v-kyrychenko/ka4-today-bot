import {bigint, bigserial, pgTable, text, timestamp, unique, varchar} from 'drizzle-orm/pg-core';
import {client} from './client.js';
import {coach} from './coach.js';
import {workoutSchedule} from './workoutSchedule.js';

export const workoutSession = pgTable(
    'workout_session',
    {
        id: bigserial('id', {mode: 'number'})
            .primaryKey(),
        workout_schedule_id: bigint('workout_schedule_id', {mode: 'number'})
            .references(() => workoutSchedule.id, {
                onDelete: 'set null',
            }),
        coach_id: bigint('coach_id', {mode: 'number'})
            .notNull()
            .references(() => coach.id),
        client_id: bigint('client_id', {mode: 'number'})
            .notNull()
            .references(() => client.id),
        scheduled_at: timestamp('scheduled_at', {mode: 'string'})
            .notNull(),
        status: varchar('status', {length: 20})
            .notNull(),
        coach_notes: text('coach_notes'),
        tags: text('tags')
            .array()
            .notNull(),
    },
    (table) => [unique('uq_workout_session_schedule_scheduled_at')
        .on(table.workout_schedule_id, table.scheduled_at)],
);
