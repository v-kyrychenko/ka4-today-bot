import {bigserial, pgTable, text, varchar} from 'drizzle-orm/pg-core';

export const coach = pgTable('coach', {
    id: bigserial('id', {mode: 'number'})
        .primaryKey(),
    sub: varchar('sub', {length: 255})
        .notNull()
        .unique(),
    first_name: varchar('first_name', {length: 60})
        .notNull(),
    last_name: varchar('last_name', {length: 60})
        .notNull(),
    bio: text('bio'),
    specialization: text('specialization'),
});
