import {bigint, bigserial, customType, index, jsonb, pgTable, text, varchar} from 'drizzle-orm/pg-core';
import type {
    LocalizedExerciseInstructions,
    LocalizedExerciseName,
} from '#app/modules/coach/exercise/domain/exercise.js';
import {coach} from './coach.js';
import {dictExercise} from './dictExercise.js';

const tsvector = customType<{data: string}>({dataType: () => 'tsvector'});

export const coachExercise = pgTable('coach_exercise', {
    id: bigserial('id', {mode: 'number'}).primaryKey(),
    name: jsonb('name').$type<LocalizedExerciseName>().notNull(),
    system_exercise_id: bigint('system_exercise_id', {mode: 'number'})
        .references(() => dictExercise.id, {onDelete: 'restrict'}),
    coach_id: bigint('coach_id', {mode: 'number'})
        .notNull()
        .references(() => coach.id, {onDelete: 'restrict'}),
    level: varchar('level', {length: 20}).notNull(),
    category: varchar('category', {length: 60}).notNull(),
    force: varchar('force', {length: 20}).notNull(),
    mechanic: varchar('mechanic', {length: 20}).notNull(),
    equipment: varchar('equipment', {length: 60}),
    primary_muscles: jsonb('primary_muscles').$type<string[]>().notNull(),
    secondary_muscles: jsonb('secondary_muscles').$type<string[]>(),
    instructions: jsonb('instructions').$type<LocalizedExerciseInstructions>().notNull(),
    images: jsonb('images').$type<string[]>(),
    video_url: text('video_url'),
    search_text: text('search_text').notNull(),
    search_vector: tsvector('search_vector').notNull(),
}, (table) => [
    index('idx_coach_exercise_coach_id').on(table.coach_id),
    index('idx_coach_exercise_bilingual_search_vector').using('gin', table.search_vector),
    index('idx_coach_exercise_bilingual_search_text').using('gin', table.search_text.op('gin_trgm_ops')),
]);
