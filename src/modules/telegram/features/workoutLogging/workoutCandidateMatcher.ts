import type {ParsedWorkoutExercise} from './workoutExerciseParser.js';
import type {WorkoutCandidate} from './workoutLoggingModel.js';

export type {WorkoutCandidate} from './workoutLoggingModel.js';

export interface MatchCandidatesRequest {
    parsedExercise: ParsedWorkoutExercise;
}

/** @deprecated Legacy workout logging no longer searches the Coach catalog. */
export function matchCandidates(_request: MatchCandidatesRequest): Promise<WorkoutCandidate[] | null> {
    return Promise.resolve(null);
}
