import {bigint, bigserial, date, pgTable, text, timestamp, varchar} from 'drizzle-orm/pg-core';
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
    lang: varchar('lang', {length: 10})
        .notNull(),
    birthday: date('birthday', {mode: 'string'})
        .notNull(),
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
});
