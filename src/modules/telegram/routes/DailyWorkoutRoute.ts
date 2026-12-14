import {DAILY_WORKOUT_ROUTE} from './constants.js';
import {BaseRoute} from './BaseRoute.js';
import {WorkoutSessionStatus} from '#app/modules/coach/workouts/domain/workoutSession.js';
import {promptReplyService} from '#app/modules/telegram/features/prompts/promptReplyService.js';
import {dailyWorkoutDelivery} from '#app/modules/telegram/features/workouts/dailyWorkoutDelivery.js';
import type {ProcessorContext} from '#app/modules/telegram/model/context.js';
import {dailyWorkoutRepository} from '#app/modules/telegram/repository/dailyWorkoutRepository.js';

export class DailyWorkoutRoute extends BaseRoute {
    canHandle(text: string | null): boolean {
        return text === DAILY_WORKOUT_ROUTE;
    }

    shouldSendProcessingNotice(): boolean {
        return false;
    }

    async execute(context: ProcessorContext, sessionId?: number): Promise<void> {
        if (context.chatId == null || context.message.chat.type !== 'private') {
            return;
        }

        const plan = await dailyWorkoutRepository.findPlanForChat(context.chatId, context.user.lang, sessionId);

        if (plan?.status === WorkoutSessionStatus.Planned && plan.exercises.length) {
            await dailyWorkoutDelivery.sendPlan(context.chatId, context.user.lang, plan);

            return;
        }

        const promptRef = plan ? 'no_plan_for_training' : 'no_training_for_today';
        const text = await promptReplyService.fetchOpenAiReply({lang: context.user.lang, promptRef});
        await dailyWorkoutDelivery.sendText(context.chatId, text);
    }
}
