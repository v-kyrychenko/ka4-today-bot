import {WORKOUT_GENERATION_HORIZON_DAYS} from '#app/app/config/workoutGenerationEnv.js';
import {getPostgresDb} from '#app/shared/persistence/postgres/postgresDb.js';
import {workoutSessionRepository} from '#app/modules/coach/workouts/repository/workoutSessionRepository.js';
import {createGenerationWindow, generateWorkoutSessions} from './generateWorkoutSessions.js';

interface ExtendWorkoutSessionHorizonRequest {
    readonly now?: Date;
    readonly coachId?: number;
}

export async function extendWorkoutSessionHorizon(request: ExtendWorkoutSessionHorizonRequest = {}) {
    const window = createGenerationWindow(request.now ?? new Date(), WORKOUT_GENERATION_HORIZON_DAYS);
    const candidates = await workoutSessionRepository.findGenerationCandidates(request.coachId);
    let insertedCount = 0;

    for (const candidate of candidates) {
        const sessions = generateWorkoutSessions({...candidate, window});
        insertedCount += await workoutSessionRepository.insert(getPostgresDb(), sessions);
    }

    return {scheduleCount: candidates.length, insertedCount, horizonDate: window.lastDate};
}
