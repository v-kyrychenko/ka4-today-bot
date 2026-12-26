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
        name: 'Жим', instructions: ['Опускай повільно'],
        sets: 3, reps: 10, weight: 0, coachNotes: 'Залиш 2 повторення', images: [], videoUrl: null,
    };
    const youtube = 'https://www.youtube.com/watch?v=wpMyPMjGHvI';
    await dailyWorkoutDelivery.sendPlan(303, 'uk', {
        scheduledAt: '2026-12-14 18:30:00', coachNotes: 'Тренуйся спокійно',
        exercises: [
            {...exercise, videoUrl: youtube, name: 'Жим 🏋️'},
            {...exercise, coachNotes: null, weight: null, images: ['press.jpg']},
            {...exercise, images: ['broken.jpg']},
        ],
    });

    assert.equal(calls.length, 5);
    const [header, video, photo, broken, fallback] = calls;
    assert.match(header[2], /18:30.*Вправ: 3/);
    assert.match(header[2], /Нотатка тренера до тренування\nТренуйся спокійно/);
    assert.match(video[3], /1\/3 · Жим 🏋️\n3 підх\. × 10 повт\. · 0 кг/);
    assert.match(video[3], /Як виконувати\n1\. Опускай повільно/);
    assert.match(video[3], /Нотатка тренера\nЗалиш 2 повторення/);
    assert.equal(video[0], 'photo');
    assert.equal(video[2], 'https://i.ytimg.com/vi/wpMyPMjGHvI/hqdefault.jpg');
    assert.equal(video[4], true);
    const instructions = 'Як виконувати\n1. Опускай повільно';
    assert.ok(video[3].endsWith(instructions));
    assert.deepEqual(video[6], [{
        type: 'expandable_blockquote',
        offset: video[3].indexOf(instructions),
        length: instructions.length,
    }]);
    assert.equal(photo[6][0].offset, photo[3].indexOf(instructions));
    assert.equal(fallback[4].entities[0].offset, fallback[2].indexOf(instructions));
    assert.deepEqual(video[5], {
        inline_keyboard: [[{text: '▶️ Дивитися на YouTube', url: youtube}]],
    });
    assert.equal(photo[2], 'https://assets.example/press.jpg');
    assert.doesNotMatch(photo[3], /Нотатка|кг/);
    assert.equal(photo[4], true);
    assert.equal(broken[0], 'photo');
    assert.equal(fallback[0], 'text');
    assert.match(fallback[2], /3\/3 · Жим/);

    const brokenVideo = 'https://youtu.be/broken12345';
    await dailyWorkoutDelivery.sendPlan(303, 'uk', {
        scheduledAt: '2026-12-14 18:30:00',
        exercises: [
            {...exercise, videoUrl: brokenVideo, images: ['press.jpg'], coachNotes: 'a'.repeat(1100)},
            {...exercise, videoUrl: brokenVideo},
        ],
    });
    const [, longText, failedThumbnail, backup, , link] = calls.slice(5);
    assert.match(longText[2], /a{1100}/);
    assert.equal(failedThumbnail[2], 'https://i.ytimg.com/vi/broken12345/hqdefault.jpg');
    assert.equal(backup[2], 'https://assets.example/press.jpg');
    assert.equal(backup[3], '');
    assert.equal(backup[5].inline_keyboard[0][0].url, brokenVideo);
    assert.ok(link[2].includes(brokenVideo));
    assert.equal(link[4].previewUrl, brokenVideo);
    assert.equal(link[4].hidePayload, true);
    const [quote] = link[4].entities;
    assert.equal(link[2].slice(quote.offset, quote.offset + quote.length), instructions);
    assert.equal(backup[6], undefined);
    assert.equal(longText[4].entities[0].offset, longText[2].indexOf(instructions));

    calls.length = 0;
    await dailyWorkoutDelivery.sendPlan(303, 'uk', {
        scheduledAt: '2026-12-14 18:30:00',
        exercises: [
            {...exercise, instructions: [' ']},
            {...exercise, instructions: ['🏋'.repeat(4000)]},
        ],
    });
    assert.equal(calls[1][4].entities, undefined);
    const parts = calls.slice(2);
    assert.ok(parts.length > 1);
    for (const [, , text, , options] of parts) {
        assert.ok(text.isWellFormed());
        const offset = Math.max(0, text.indexOf('Як виконувати'));
        assert.deepEqual(options.entities, [{
            type: 'expandable_blockquote',
            offset,
            length: text.length - offset,
        }]);
    }
    assert.doesNotMatch(JSON.stringify(logs), /press\.jpg|broken\.jpg|youtube|ytimg|Тренуйся|Жим|повторення/);
});
