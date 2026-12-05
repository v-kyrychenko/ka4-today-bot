import type {SaveWorkoutScheduleRequest} from '../domain/workoutSchedule.js';
import {workoutScheduleRepository} from '../repository/workoutScheduleRepository.js';

export async function saveWorkoutSchedule(request: SaveWorkoutScheduleRequest) {
    return workoutScheduleRepository.save(request);
}
