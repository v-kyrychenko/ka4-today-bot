import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {loadSourceModule} from '../../helpers/loadSourceModule.mjs';

const {parseIsoDate, toIsoDate, minusDays, toIsoDateInTimeZone, toTimestampInTimeZone} = await loadSourceModule(
    'src/shared/utils/dateUtils.ts',
);

test('timezone helpers preserve milliseconds and return canonical PostgreSQL wall-clock timestamps', () => {
    const date = new Date('2026-12-31T22:00:00.007Z');

    assert.equal(toTimestampInTimeZone(date, 'Europe/Kyiv'), '2027-01-01 00:00:00.007');
    assert.equal(toIsoDateInTimeZone(date, 'Europe/Kyiv'), '2027-01-01');
    assert.equal(toTimestampInTimeZone(date, 'UTC'), '2026-12-31 22:00:00.007');
    assert.equal(date.toISOString(), '2026-12-31T22:00:00.007Z');
});

test('timezone helpers support negative and fractional-hour offsets', () => {
    const date = new Date('2026-01-01T00:00:00.000Z');

    assert.equal(toTimestampInTimeZone(date, 'America/New_York'), '2025-12-31 19:00:00.000');
    assert.equal(toIsoDateInTimeZone(date, 'America/New_York'), '2025-12-31');
    assert.equal(toTimestampInTimeZone(date, 'Asia/Kolkata'), '2026-01-01 05:30:00.000');
});

test('Kyiv conversion observes the spring daylight saving jump', () => {
    assert.equal(toTimestampInTimeZone(new Date('2026-03-29T00:59:59.123Z'), 'Europe/Kyiv'), '2026-03-29 02:59:59.123');
    assert.equal(toTimestampInTimeZone(new Date('2026-03-29T01:00:00.000Z'), 'Europe/Kyiv'), '2026-03-29 04:00:00.000');
});

test('Kyiv conversion preserves the existing wall-clock representation during the repeated autumn hour', () => {
    for (const instant of ['2026-10-25T00:30:00.456Z', '2026-10-25T01:30:00.456Z']) {
        assert.equal(toTimestampInTimeZone(new Date(instant), 'Europe/Kyiv'), '2026-10-25 03:30:00.456');
    }
});

test('timezone helpers reject invalid dates and unknown timezone identifiers', () => {
    assert.throws(() => toTimestampInTimeZone(new Date(NaN), 'Europe/Kyiv'), RangeError);
    assert.throws(() => toIsoDateInTimeZone(new Date(), 'invalid/timezone'), RangeError);
});

test('existing UTC helpers retain their formats, leap-day behavior and immutable input', () => {
    const date = new Date('2028-03-01T12:34:56.789Z');

    assert.equal(parseIsoDate('2028-02-29')
        .toISOString(), '2028-02-29T00:00:00.000Z');
    assert.equal(toIsoDate(date), '2028-03-01');
    assert.equal(minusDays(date, 1)
        .toISOString(), '2028-02-29T12:34:56.789Z');
    assert.equal(date.toISOString(), '2028-03-01T12:34:56.789Z');
});
