import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {loadSourceModule} from '../../../helpers/loadSourceModule.mjs';

const telegram = await loadSourceModule('src/modules/telegram/model/telegram.ts');
const {queueRequestEnvelopeSchema} = await loadSourceModule(
    'src/modules/telegram/features/sqs/sqsFifoMessageMetadata.ts',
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

test('AI exercise replies trim text and validate images', () => {
    assert.deepEqual(exerciseReplySchema.parse({name: ' Bench ', instructions: ' Lift ', images: [' key ']}), {
        name: 'Bench',
        instructions: 'Lift',
        images: ['key'],
    });
    assert.equal(exerciseReplySchema.safeParse({name: 'Bench', instructions: 'Lift', images: [42]}).success, false);
});

test('private chat sender must match the positive chat ID', () => {
    const chat = {id: 42, type: 'private'};
    assert.equal(telegram.isPrivateChatFromSender(chat, 42), true);
    assert.equal(telegram.isPrivateChatFromSender(chat, 43), false);
    assert.equal(telegram.isPrivateChatFromSender(chat), false);
    for (const type of ['group', 'supergroup', 'channel', undefined]) {
        assert.equal(telegram.isPrivateChatFromSender({...chat, type}, 42), false);
    }
    assert.equal(telegram.isPrivateChatFromSender({id: 0, type: 'private'}, 0), false);
});
