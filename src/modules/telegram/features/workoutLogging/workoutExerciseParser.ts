import {log} from '#app/shared/logging/index.js';
import {promptReplyService} from '#app/modules/telegram/features/prompts/promptReplyService.js';
import {parseJsonFromText} from '#app/shared/utils/json.js';
import {exerciseParseReplySchema, type ExerciseParseReply} from './workoutLoggingModel.js';
import type {ParsedWorkoutExercise} from './workoutLoggingModel.js';

export type {ParsedWorkoutExercise} from './workoutLoggingModel.js';

export interface ParseExerciseMessageRequest {
    message: string;
    lang?: string | null;
}

const WORKOUT_EXERCISE_PARSER_PROMPT_REF = 'workout_exercise_parser';

export async function parseExerciseMessage(
    request: ParseExerciseMessageRequest,
): Promise<ParsedWorkoutExercise | null> {
    const rawReply = await promptReplyService.fetchOpenAiReply({
        lang: request.lang,
        promptRef: WORKOUT_EXERCISE_PARSER_PROMPT_REF,
        variables: {USER_INPUT: request.message},
    });

    const reply = parseExerciseParseReply(rawReply);
    const exercise = reply ? toParsedExercise(reply) : null;

    log(
        exercise
            ? `Parsed exercise message: ${JSON.stringify(exercise)}`
            : `Could not parse exercise message, raw reply: ${rawReply}`,
    );

    return exercise;
}

function toParsedExercise(reply: ExerciseParseReply): ParsedWorkoutExercise | null {
    if (reply.multipleExercises || (reply.weightRequired && reply.weight == null)) {
        return null;
    }

    return {
        name: reply.exerciseName,
        reps: reply.reps,
        sets: reply.sets,
        weight: reply.weight,
    };
}

function parseExerciseParseReply(text: string): ExerciseParseReply | null {
    try {
        const result = exerciseParseReplySchema.safeParse(parseJsonFromText(text));

        return result.success ? result.data : null;
    } catch {
        return null;
    }
}
