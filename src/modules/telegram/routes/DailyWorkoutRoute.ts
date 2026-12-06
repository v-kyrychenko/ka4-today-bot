import {DAILY_WORKOUT_ROUTE} from './constants.js';
import {BaseRoute} from './BaseRoute.js';
import {OpenAIError} from '#app/shared/errors/index.js';
import {log} from '#app/shared/logging/index.js';
import {promptReplyService} from '#app/modules/telegram/features/prompts/promptReplyService.js';
import {telegramMessagingService} from '#app/modules/telegram/features/messaging/telegramMessagingService.js';
import type {ProcessorContext} from '#app/modules/telegram/model/context.js';
import {exerciseImageSigning} from '#app/modules/telegram/features/workouts/exerciseImageSigning.js';
import {
    Exercise,
    ExerciseWithSignedImages,
    exerciseReplySchema,
} from '#app/modules/telegram/features/workouts/workout.js';
import {tgUserRepository} from '#app/modules/telegram/repository/tgUserRepository.js';
import {parseJsonArrayFromText} from '#app/shared/utils/json.js';

const PROMPT_REF = 'daily_workout';
const PROMPT_REF_NOT_TODAY = 'no_training_for_today';
const PROMPT_REF_NOT_NO_PLAN = 'no_plan_for_training';

export class DailyWorkoutRoute extends BaseRoute {
    canHandle(text: string | null): boolean {
        return text === DAILY_WORKOUT_ROUTE;
    }

    async execute(context: ProcessorContext): Promise<void> {
        const chatId = context.chatId;

        if (chatId == null) {
            throw new OpenAIError('chatId is mandatory');
        }

        const scheduled = await tgUserRepository.getUserScheduledForDay(chatId);
        log(`ChatId:${chatId}, found scheduled training for today:${JSON.stringify(scheduled)}`);

        if (!scheduled) {
            await sendPromptReply(context, PROMPT_REF_NOT_TODAY);

            return;
        }

        const plan = scheduled.workout?.plan;

        if (plan == null) {
            await sendPromptReply(context, PROMPT_REF_NOT_NO_PLAN);

            return;
        }

        await sendWorkoutExercises(context, plan);
    }
}

async function sendPromptReply(context: ProcessorContext, promptRef: string): Promise<void> {
    const reply = await promptReplyService.fetchOpenAiReply({
        lang: context.user.lang,
        promptRef,
    });

    await telegramMessagingService.sendMessage(context, reply);
}

async function sendWorkoutExercises(context: ProcessorContext, plan: unknown): Promise<void> {
    const reply = await promptReplyService.fetchOpenAiReply({
        lang: context.user.lang,
        promptRef: PROMPT_REF,
        variables: {plan},
    });
    const exercises = parseSafeJsonExercises(reply);
    const exercisesWithUrls = await generateSignedUrls(exercises);

    for (const [index, exercise] of exercisesWithUrls.entries()) {
        const emojiIndex = toEmojiNumber(index + 1);
        const caption = `${emojiIndex} ${exercise.name}\n${exercise.instructions}`;

        await telegramMessagingService.sendMessage(context, caption);
        await telegramMessagingService.sendWithMedia(context, exercise.signedImages);
    }
}

async function generateSignedUrls(exercises: Exercise[]): Promise<ExerciseWithSignedImages[]> {
    return Promise.all(
        exercises.map(async (exercise) => {
            const signedImages = await exerciseImageSigning.signExerciseImageUrls(exercise.images);

            return new ExerciseWithSignedImages({
                ...exercise,
                signedImages,
            });
        }),
    );
}

function parseSafeJsonExercises(text: string): Exercise[] {
    try {
        const parsed = parseJsonArrayFromText(text);

        if (!parsed) {
            return [];
        }

        return parsed.flatMap((item) => {
            const result = exerciseReplySchema.safeParse(item);

            return result.success ? [new Exercise(result.data)] : [];
        });
    } catch {
        throw new OpenAIError(`Corrupted json returned by openai:${text}`);
    }
}

export function toEmojiNumber(value: number): string {
    const base = 0x0030;
    const vs16 = 0xfe0f;
    const keycap = 0x20e3;

    return [...value.toString()].map((digit) => String.fromCodePoint(base + Number(digit), vs16, keycap))
        .join('');
}
