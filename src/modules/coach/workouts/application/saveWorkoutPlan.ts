import type {SaveWorkoutPlanRequest, WorkoutPlan} from '#app/modules/coach/workouts/domain/workoutPlan.js';
import {workoutPlanRepository} from '#app/modules/coach/workouts/repository/workoutPlanRepository.js';

export async function saveWorkoutPlan(request: SaveWorkoutPlanRequest): Promise<WorkoutPlan> {
    return workoutPlanRepository.save(request);
}
