import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {loadSourceModule} from '../../../../helpers/loadSourceModule.mjs';

test('workout delivery renders notes, localized steps and media without exposing them to logs', async (t) => {
    const plugin = {
        name: 'daily-workout-telegram',
        setup(context) {
            context.onResolve({filter: /telegramClient\.js$/}, () => ({path: 'telegram', namespace: 'workout'}));
            context.onResolve({filter: /exerciseImageSigning\.js$/}, () => ({path: 'signing', namespace: 'workout'}));
            context.onResolve({filter: /\/logging\/index\.js$/}, () => ({path: 'logs', namespace: 'workout'}));
            context.onLoad({filter: /.*/, namespace: 'workout'}, ({path}) => ({
                contents: {
                    telegram: 'export const telegramClient = globalThis.__workoutDelivery.telegram;',
                    signing: 'export const exerciseImageSigning = globalThis.__workoutDelivery.signing;',
                    logs: 'export const {log, logError} = globalThis.__workoutDelivery;',
                }[path],
                loader: 'js',
            }));
        },
    };
    const calls = [];
    const logs = [];
    globalThis.__workoutDelivery = {
        telegram: {
            async sendMessage(...args) {calls.push(['text', ...args]);},
            async sendPhoto(...args) {
                calls.push(['photo', ...args]);
                if (args[1].includes('broken')) throw new Error(args[1]);
            },
        },
        signing: {async signExerciseImageUrl(key) {return 'https://assets.example/' + key;}},
        log: (...args) => logs.push(args),
        logError: (...args) => logs.push(args),
    };
    t.after(() => {delete globalThis.__workoutDelivery;});
    const {dailyWorkoutDelivery} = await loadSourceModule(
        'src/modules/telegram/features/workouts/dailyWorkoutDelivery.ts', [plugin],
    );
    const exercise = {
        name: {uk: 'Жим', en: 'Press'}, instructions: {en: ['Lower slowly'], uk: ['Опускай повільно']},
        sets: 3, reps: 10, weight: 0, coachNotes: 'Залиш 2 повторення', images: [], videoUrl: null,
    };
    const youtube = 'https://www.youtube.com/watch?v=example';
    await dailyWorkoutDelivery.sendPlan(303, 'uk', {
        scheduledAt: '2026-12-14 18:30:00', coachNotes: 'Тренуйся спокійно',
        exercises: [
            {...exercise, videoUrl: youtube},
            {...exercise, coachNotes: null, weight: null, images: ['press.jpg']},
            {...exercise, images: ['broken.jpg']},
        ],
    });

    assert.equal(calls.length, 5);
    const [header, video, photo, broken, fallback] = calls;
    assert.match(header[2], /18:30.*Вправ: 3/);
    assert.match(header[2], /Нотатка тренера до тренування\nТренуйся спокійно/);
    assert.match(video[2], /1\/3 · Жим\n3 підх\. × 10 повт\. · 0 кг/);
    assert.match(video[2], /Як виконувати\n1\. Опускай повільно/);
    assert.match(video[2], /Нотатка тренера\nЗалиш 2 повторення/);
    assert.deepEqual(video[4], {previewUrl: youtube, hidePayload: true});
    assert.equal(photo[2], 'https://assets.example/press.jpg');
    assert.doesNotMatch(photo[3], /Нотатка|кг/);
    assert.equal(photo[4], true);
    assert.equal(broken[0], 'photo');
    assert.equal(fallback[0], 'text');
    assert.match(fallback[2], /3\/3 · Жим/);
    assert.doesNotMatch(JSON.stringify(logs), /press\.jpg|broken\.jpg|youtube|Тренуйся|Жим|повторення/);
});
