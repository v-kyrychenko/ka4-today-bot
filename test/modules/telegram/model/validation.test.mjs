import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {loadSourceModule} from '../../../helpers/loadSourceModule.mjs';

const telegram = await loadSourceModule('src/modules/telegram/model/telegram.ts');
const {queueRequestEnvelopeSchema} = await loadSourceModule(
    'src/modules/telegram/features/sqs/sqsFifoMessageMetadata.ts',
);
const {workoutLoggingDataSchema, exerciseParseReplySchema} = await loadSourceModule(
    'src/modules/telegram/features/workoutLogging/workoutLoggingModel.ts',
);
const {exerciseReplySchema} = await loadSourceModule('src/modules/telegram/features/workouts/workout.ts');

test('Telegram schemas retain unknown provider fields and negative group IDs', () => {
    const update = {
        update_id: 123,
        future_field: {enabled: true},
        message: {chat: {id: -100123, title: 'Group'}, text: 'hello', date: 123456},
    };
    assert.deepEqual(telegram.telegramWebhookUpdateSchema.parse(update), update);
    assert.deepEqual(queueRequestEnvelopeSchema.parse({request: update}), {request: update});
    assert.equal(queueRequestEnvelopeSchema.safeParse({request: JSON.stringify(update)}).success, true);
    assert.equal(
        telegram.telegramWebhookUpdateSchema.safeParse({
            callback_query: {
                id: 'callback',
                data: 'confirm',
                from: {id: 42},
                message: {chat: {id: -100123}},
            },
        }).success,
        true,
    );

    for (const value of [[], null, {message: {chat: {id: '42'}}}, {message: {chat: {id: 0}}}]) {
        assert.equal(telegram.telegramWebhookUpdateSchema.safeParse(value).success, false);
    }
});

test('workout state validates nested pending data and preserves additional state fields', () => {
    const valid = {
        sessionId: 5,
        clientId: 777,
        futureField: true,
        pending: {
            rawDescription: 'bench 4x10',
            parsedExercise: {name: 'Bench', reps: 10, sets: 4, weight: null},
            candidates: [{exerciseId: 1, name: 'Bench', reps: 10, sets: 4, weight: null, imageUrl: null}],
        },
    };
    assert.deepEqual(workoutLoggingDataSchema.parse(valid), valid);

    for (const value of [
        {...valid, sessionId: '5'},
        {...valid, retryUsed: 'false'},
        {...valid, pending: {}},
        {...valid, pending: {...valid.pending, candidates: [{}]}},
    ]) {
        assert.equal(workoutLoggingDataSchema.safeParse(value).success, false);
    }
});

test('AI workout schemas preserve optional weight and trim exercise text without coercing repetitions', () => {
    const result = exerciseParseReplySchema.parse({exerciseName: ' Bench ', reps: 10, sets: 4, weight: 'unknown'});
    assert.equal(result.exerciseName, 'Bench');
    assert.equal(result.weight, null);
    assert.equal(result.weightRequired, false);
    assert.equal(result.multipleExercises, false);
    assert.equal(exerciseParseReplySchema.safeParse({exerciseName: 'Bench', reps: '10', sets: 4}).success, false);
    assert.deepEqual(exerciseReplySchema.parse({name: ' Bench ', instructions: ' Lift ', images: [' key ']}), {
        name: 'Bench',
        instructions: 'Lift',
        images: ['key'],
    });
    assert.equal(exerciseReplySchema.safeParse({name: 'Bench', instructions: 'Lift', images: [42]}).success, false);
});
