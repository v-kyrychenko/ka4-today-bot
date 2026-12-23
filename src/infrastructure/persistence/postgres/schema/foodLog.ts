import {bigint, bigserial, index, integer, pgTable, text, timestamp, varchar} from 'drizzle-orm/pg-core';
import {client} from './client.js';

export const foodLog = pgTable('food_log', {
    id: bigserial('id', {mode: 'number'})
        .primaryKey(),
    client_id: bigint('client_id', {mode: 'number'})
        .notNull()
        .references(() => client.id),
    logged_at: timestamp('logged_at', {mode: 'string'})
        .notNull(),
    description: text('description')
        .notNull(),
    comment: text('comment'),
    calories: integer('calories').notNull(),
    protein: integer('protein').notNull(),
    fat: integer('fat').notNull(),
    carbohydrates: integer('carbohydrates').notNull(),
    idempotency_key: varchar('idempotency_key', {length: 100}).notNull().unique(),
}, (table) => [index('idx_food_log_client_logged_at').on(table.client_id, table.logged_at)]);
