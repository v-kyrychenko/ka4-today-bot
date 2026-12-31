import type {SaveWorkoutResultsRequest, WorkoutResults} from '#app/modules/coach/workouts/domain/workoutResults.js';
import {workoutResultsRepository} from '#app/modules/coach/workouts/repository/workoutResultsRepository.js';

export async function saveWorkoutResults(request: SaveWorkoutResultsRequest): Promise<WorkoutResults> {
    return workoutResultsRepository.save(request);
}
