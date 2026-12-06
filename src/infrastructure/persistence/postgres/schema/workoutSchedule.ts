import {bigint, bigserial, pgTable, text, time, unique, varchar} from 'drizzle-orm/pg-core';

export const workoutSchedule = pgTable(
    'workout_schedule',
    {
        id: bigserial('id', {mode: 'number'})
            .primaryKey(),
        client_id: bigint('client_id', {mode: 'number'})
            .notNull(),
        day_of_week: varchar('day_of_week', {length: 5})
            .notNull(),
        start_time: time('start_time')
            .notNull(),
        tags: text('tags')
            .array()
            .notNull(),
    },
    (table) => [unique('uq_workout_schedule_client_id_day_of_week')
        .on(table.client_id, table.day_of_week)],
);
