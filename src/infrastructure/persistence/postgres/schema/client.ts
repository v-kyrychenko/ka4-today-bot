import {bigint, bigserial, date, numeric, pgTable, text, timestamp, uuid, varchar} from 'drizzle-orm/pg-core';
import {coach} from './coach.js';

export const client = pgTable('client', {
    id: bigserial('id', {mode: 'number'})
        .primaryKey(),
    coach_id: bigint('coach_id', {mode: 'number'})
        .notNull()
        .references(() => coach.id),
    first_name: varchar('first_name', {length: 60})
        .notNull(),
    last_name: varchar('last_name', {length: 60})
        .notNull(),
    status: varchar('status', {length: 20})
        .notNull(),
    height: numeric('height', {mode: 'number'}),
    birthday: date('birthday', {mode: 'string'}),
    created_at: timestamp('created_at', {mode: 'string'})
        .notNull(),
    last_activity: timestamp('last_activity', {mode: 'string'}),
    goals: text('goals'),
    notes: text('notes'),
    gender: varchar('gender', {length: 20})
        .default('UNKNOWN')
        .notNull(),
    phone: varchar('phone', {length: 50}),
    fitness_level: varchar('fitness_level', {length: 25}),
    key: uuid('key')
        .defaultRandom()
        .notNull()
        .unique('client_key_unique'),
});
