import {workoutScheduleRepository} from '#app/modules/coach/workouts/repository/workoutScheduleRepository.js';

export async function getWorkoutSchedule(coachId: number, clientId: number) {
    return workoutScheduleRepository.findByClient(coachId, clientId);
}
