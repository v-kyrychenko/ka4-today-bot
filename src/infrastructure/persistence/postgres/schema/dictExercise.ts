import {bigserial, boolean, customType, index, jsonb, pgTable, text, varchar} from 'drizzle-orm/pg-core';
import type {LocalizedExerciseName} from '#app/shared/domain/exerciseContent.js';

const tsvector = customType<{data: string}>({dataType: () => 'tsvector'});

export const dictExercise = pgTable('dict_exercise', {
    id: bigserial('id', {mode: 'number'})
        .primaryKey(),
    isDefault: boolean('is_default')
        .notNull()
        .default(false),
    name: jsonb('name')
        .$type<LocalizedExerciseName>()
        .notNull(),
    key: varchar('key', {length: 60})
        .unique()
        .notNull(),
    level: varchar('level', {length: 20})
        .notNull(),
    category: varchar('category', {length: 60})
        .notNull(),
    force: varchar('force', {length: 20})
        .notNull(),
    mechanic: varchar('mechanic', {length: 20})
        .notNull(),
    equipment: varchar('equipment', {length: 60}),
    primaryMuscles: jsonb('primary_muscles')
        .notNull(),
    secondaryMuscles: jsonb('secondary_muscles'),
    instructions: jsonb('instructions')
        .notNull(),
    images: jsonb('images')
        .notNull(),
    videoUrl: text('video_url'),
    searchText: text('search_text')
        .notNull(),
    searchVector: tsvector('search_vector')
        .notNull(),
}, (table) => [
    index('idx_dict_exercise_bilingual_search_vector').using('gin', table.searchVector),
    index('idx_dict_exercise_bilingual_search_text').using('gin', table.searchText.op('gin_trgm_ops')),
]);
