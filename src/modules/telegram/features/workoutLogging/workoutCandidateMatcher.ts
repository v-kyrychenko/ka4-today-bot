import {exerciseMapper} from '#app/infrastructure/persistence/postgres/mappers/exerciseMapper.js';
import type {RankedDictExerciseRow} from '#app/infrastructure/persistence/postgres/models/exerciseRow.js';
import {exerciseRepository} from '#app/modules/coach/exercise/repository/exerciseRepository.js';
import {log} from '#app/shared/logging/index.js';
import {exerciseImageSigning} from '#app/modules/telegram/features/workouts/exerciseImageSigning.js';
import type {ParsedWorkoutExercise} from './workoutExerciseParser.js';
import type {WorkoutCandidate} from './workoutLoggingModel.js';

export type {WorkoutCandidate} from './workoutLoggingModel.js';

export interface MatchCandidatesRequest {
    parsedExercise: ParsedWorkoutExercise;
}

const EXERCISE_SEARCH_FIRST_PAGE = 1;
const EXERCISE_CANDIDATE_LIMIT = 3;
const HIGH_CONFIDENCE_SCORE_THRESHOLD = 300;

export async function matchCandidates(request: MatchCandidatesRequest): Promise<WorkoutCandidate[] | null> {
    const {parsedExercise} = request;
    const searchResult = await exerciseRepository.search({
        q: parsedExercise.name,
        page: EXERCISE_SEARCH_FIRST_PAGE,
        limit: EXERCISE_CANDIDATE_LIMIT,
    });

    if (!searchResult.items.length) {
        log(`No catalog candidates matched for "${parsedExercise.name}"`);

        return null;
    }

    const matchedExercises =
        searchResult.items[0].score >= HIGH_CONFIDENCE_SCORE_THRESHOLD
            ? searchResult.items.slice(0, 1)
            : searchResult.items;

    const candidates = await Promise.all(matchedExercises.map((exercise) => toCandidate(exercise, parsedExercise)));

    log(
        `Matched ${candidates.length} catalog candidates for "${parsedExercise.name}": ` +
            JSON.stringify(candidates.map((candidate) => ({
                exerciseId: candidate.exerciseId,
                name: candidate.name,
            }))),
    );

    return candidates;
}

async function toCandidate(
    exercise: RankedDictExerciseRow,
    parsedExercise: ParsedWorkoutExercise,
): Promise<WorkoutCandidate> {
    return {
        exerciseId: exercise.id,
        name: exerciseMapper.toLocalizedName(exercise.name, 'en'),
        reps: parsedExercise.reps,
        sets: parsedExercise.sets,
        weight: parsedExercise.weight,
        imageUrl: await signFirstImageUrl(exerciseMapper.toStringArray(exercise.images)),
    };
}

async function signFirstImageUrl(images: string[]): Promise<string | null> {
    const [key] = images;

    if (!key) {
        return null;
    }

    return exerciseImageSigning.signExerciseImageUrl(key);
}
