import {DAILY_WORKOUT_ROUTE} from './constants.js';
import {BaseRoute} from './BaseRoute.js';
import {WorkoutSessionStatus} from '#app/shared/domain/workoutSessionStatus.js';
import {promptReplyService} from '#app/modules/telegram/features/prompts/promptReplyService.js';
import {dailyWorkoutDelivery} from '#app/modules/telegram/features/workouts/dailyWorkoutDelivery.js';
import type {ProcessorContext} from '#app/modules/telegram/model/context.js';
import {isPrivateChatFromSender} from '#app/modules/telegram/model/telegram.js';
import {dailyWorkoutRepository} from '#app/modules/telegram/repository/dailyWorkoutRepository.js';

export class DailyWorkoutRoute extends BaseRoute {
    readonly routeId = DAILY_WORKOUT_ROUTE;

    shouldSendProcessingNotice(): boolean {
        return false;
    }

    async execute(
        context: ProcessorContext,
        sessionId?: number,
        senderId = context.message.from?.id,
    ): Promise<void> {
        if (context.chatId !== context.message.chat.id || !isPrivateChatFromSender(context.message.chat, senderId)) {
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
