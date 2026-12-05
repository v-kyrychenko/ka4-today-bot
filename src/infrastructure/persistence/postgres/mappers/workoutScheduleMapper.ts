import {workoutScheduleSchema} from '../../../../modules/coach/workouts/domain/workoutSchedule.js';
import type {SaveWorkoutScheduleRequest} from '../../../../modules/coach/workouts/domain/workoutSchedule.js';
import type {workoutSchedule} from '../schema/workoutSchedule.js';

export const workoutScheduleMapper = {toRow, toAppModel};

function toRow(request: SaveWorkoutScheduleRequest): typeof workoutSchedule.$inferInsert {
    return {
        client_id: request.clientId,
        day_of_week: request.input.dayOfWeek,
        start_time: request.input.startTime,
        tags: request.input.tags,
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
