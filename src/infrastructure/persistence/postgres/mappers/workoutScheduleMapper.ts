import {workoutScheduleSchema} from '#app/modules/coach/workouts/domain/workoutSchedule.js';
import type {WorkoutScheduleInput} from '#app/modules/coach/workouts/domain/workoutSchedule.js';
import type {workoutSchedule} from '#app/infrastructure/persistence/postgres/schema/workoutSchedule.js';

export const workoutScheduleMapper = {toRow, toAppModel};

function toRow(clientId: number, input: WorkoutScheduleInput): typeof workoutSchedule.$inferInsert {
    return {
        client_id: clientId,
        day_of_week: input.dayOfWeek,
        start_time: input.startTime,
        tags: input.tags,
    };
}

function toAppModel(row: typeof workoutSchedule.$inferSelect) {
    return workoutScheduleSchema.parse({
        id: row.id,
        clientId: row.client_id,
        dayOfWeek: row.day_of_week,
        startTime: row.start_time.slice(0, 5),
        tags: row.tags,
    });
}
