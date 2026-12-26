import {workoutSessionRepository} from '#app/modules/coach/workouts/repository/workoutSessionRepository.js';

export async function getWorkoutById(coachId: number, workoutId: number, lang?: string) {
    return workoutSessionRepository.findById(coachId, workoutId, lang);
}
