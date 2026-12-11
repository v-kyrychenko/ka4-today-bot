import {workoutSessionRepository} from '#app/modules/coach/workouts/repository/workoutSessionRepository.js';

export async function getWorkoutById(coachId: number, workoutId: number) {
    return workoutSessionRepository.findById(coachId, workoutId);
}
