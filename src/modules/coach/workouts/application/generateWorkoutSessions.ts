import {APP_TIMEZONE} from '#app/app/config/constants.js';
import {toTimestampInTimeZone} from '#app/shared/utils/dateUtils.js';
import {DAYS_SHORT} from '#app/shared/utils/dayOfWeek.js';
import type {WorkoutSchedule} from '#app/modules/coach/workouts/domain/workoutSchedule.js';
import {WorkoutSessionStatus, type GeneratedWorkoutSession} from '#app/modules/coach/workouts/domain/workoutSession.js';

export interface GenerationWindow {
    readonly now: string;
    readonly lastDate: string;
}

export interface GenerateWorkoutSessionsRequest {
    readonly schedule: WorkoutSchedule;
    readonly coachId: number;
    readonly window: GenerationWindow;
    readonly latestScheduledAt?: string | null;
}

export function createGenerationWindow(now: Date, horizonDays: number): GenerationWindow {
    const localNow = toTimestampInTimeZone(now, APP_TIMEZONE);
    const today = Temporal.PlainDate.from(localNow.slice(0, 10));

    return {
        now: localNow,
        lastDate: today.add({days: horizonDays})
            .toString(),
    };
}

export function generateWorkoutSessions(request: GenerateWorkoutSessionsRequest): GeneratedWorkoutSession[] {
    const sessions: GeneratedWorkoutSession[] = [];
    let date = Temporal.PlainDate.from(request.window.now.slice(0, 10));

    while (Temporal.PlainDate.compare(date, request.window.lastDate) <= 0) {
        const scheduledAt = `${date.toString()} ${request.schedule.startTime}:00`;
        const dayOfWeek = DAYS_SHORT[date.dayOfWeek % DAYS_SHORT.length];

        if (dayOfWeek === request.schedule.dayOfWeek && isMissingFutureStart(scheduledAt, request)) {
            sessions.push({
                workoutScheduleId: request.schedule.id,
                clientId: request.schedule.clientId,
                coachId: request.coachId,
                scheduledAt,
                status: WorkoutSessionStatus.New,
                tags: [...request.schedule.tags],
            });
        }

        date = date.add({days: 1});
    }

    return sessions;
}

function isMissingFutureStart(scheduledAt: string, request: GenerateWorkoutSessionsRequest): boolean {
    // Pad seconds so an occurrence exactly at now is not treated as future.
    return (
        `${scheduledAt}.000` > request.window.now &&
        (!request.latestScheduledAt || scheduledAt > request.latestScheduledAt)
    );
}
