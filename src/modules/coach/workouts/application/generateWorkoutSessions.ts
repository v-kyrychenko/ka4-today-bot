import {APP_TIMEZONE} from '#app/app/config/constants.js';
import {parseIsoDate, toIsoDate, toTimestampInTimeZone} from '#app/shared/utils/dateUtils.js';
import {WorkoutDayOfWeek, type WorkoutSchedule} from '#app/modules/coach/workouts/domain/workoutSchedule.js';
import type {GeneratedWorkoutSession} from '#app/modules/coach/workouts/domain/workoutSession.js';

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

const weekdays = [
    WorkoutDayOfWeek.Sunday, WorkoutDayOfWeek.Monday, WorkoutDayOfWeek.Tuesday, WorkoutDayOfWeek.Wednesday,
    WorkoutDayOfWeek.Thursday, WorkoutDayOfWeek.Friday, WorkoutDayOfWeek.Saturday,
];

export function createGenerationWindow(now: Date, horizonDays: number): GenerationWindow {
    const localNow = toTimestampInTimeZone(now, APP_TIMEZONE);
    const end = parseIsoDate(localNow.slice(0, 10));
    end.setUTCDate(end.getUTCDate() + horizonDays);

    return {
        now: localNow,
        lastDate: toIsoDate(end),
    };
}

export function generateWorkoutSessions(request: GenerateWorkoutSessionsRequest): GeneratedWorkoutSession[] {
    const sessions: GeneratedWorkoutSession[] = [];
    const date = parseIsoDate(request.window.now.slice(0, 10));

    while (toIsoDate(date) <= request.window.lastDate) {
        const scheduledAt = `${toIsoDate(date)} ${request.schedule.startTime}:00`;
        if (weekdays[date.getUTCDay()] === request.schedule.dayOfWeek && isMissingFutureStart(scheduledAt, request)) {
            sessions.push({
                workoutScheduleId: request.schedule.id, clientId: request.schedule.clientId,
                coachId: request.coachId, scheduledAt, status: 'NEW', tags: [...request.schedule.tags],
            });
        }
        date.setUTCDate(date.getUTCDate() + 1);
    }

    return sessions;
}

function isMissingFutureStart(scheduledAt: string, request: GenerateWorkoutSessionsRequest): boolean {
    // Pad seconds so an occurrence exactly at now is not treated as future.
    return `${scheduledAt}.000` > request.window.now
        && (!request.latestScheduledAt || scheduledAt > request.latestScheduledAt);
}
