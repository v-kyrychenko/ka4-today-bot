import type {SaveWorkoutScheduleRequest} from '#app/modules/coach/workouts/domain/workoutSchedule.js';
import {workoutScheduleRepository} from '#app/modules/coach/workouts/repository/workoutScheduleRepository.js';

export async function saveWorkoutSchedule(request: SaveWorkoutScheduleRequest) {
    return workoutScheduleRepository.save(request);
}
