import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {loadSourceModule} from '../../../../helpers/loadSourceModule.mjs';

const parser = await loadSourceModule('src/modules/telegram/features/measurements/bodyMeasurementsParser.ts');
const {bodyMeasurementsRequestSchema} = await loadSourceModule(
    'src/modules/telegram/features/measurements/bodyMeasurementsModel.ts',
);

test('AI measurements normalize and round valid items while skipping invalid entries and duplicates', () => {
    const measurements = [
        {type: ' weight ', value: 78.456},
        {type: 'WAIST', value: 84, unit: ' CM '},
        {type: 'WEIGHT', value: 99, unit: 'kg'},
        {type: 'CHEST', value: '100', unit: 'cm'},
        {type: 'HIPS', value: 90, unit: 'kg'},
        {type: 'CALF', value: 38, unit: 'cm'},
        null,
    ];
    const expected = [
        {type: 'WEIGHT', value: 78.5, unit: 'kg'},
        {type: 'WAIST', value: 84, unit: 'cm'},
    ];
    assert.deepEqual(parser.parseMeasurementsReply(JSON.stringify(measurements)), expected);
    assert.deepEqual(parser.parseMeasurementsReply('```json\n' + JSON.stringify({measurements}) + '\n```'), expected);
    assert.deepEqual(parser.parseMeasurementsReply('not JSON'), []);
    assert.deepEqual(parser.parseMeasurementsReply('{}'), []);
});

test('stored measurement data filters malformed entries without losing valid measurements', () => {
    const valid = {type: 'WEIGHT', value: 78.5, unit: 'kg'};
    assert.deepEqual(parser.getStoredMeasurements({measurements: [valid, null, {...valid, value: '78.5'}]}), [valid]);
    assert.deepEqual(parser.getStoredMeasurements(null), []);
});

test('measurement HTTP schema rejects unknown fields, duplicates, bad units, future dates, and excess precision', () => {
    const valid = {
        initData: 'signed-data',
        measuredAt: '2024-02-29',
        measurements: [{type: 'WEIGHT', value: 78.5, unit: 'kg'}],
    };
    assert.deepEqual(bodyMeasurementsRequestSchema.parse(valid), valid);

    for (const request of [
        {...valid, extra: true},
        {...valid, measuredAt: '2023-02-29'},
        {...valid, measuredAt: '9999-12-31'},
        {...valid, measurements: []},
        {...valid, measurements: [...valid.measurements, ...valid.measurements]},
        {...valid, measurements: [{type: 'WEIGHT', value: 78.55, unit: 'kg'}]},
        {...valid, measurements: [{type: 'WEIGHT', value: 78.5, unit: 'cm'}]},
        {...valid, measurements: [{type: 'WEIGHT', value: 78.5, unit: 'kg', extra: true}]},
    ]) {
        assert.equal(bodyMeasurementsRequestSchema.safeParse(request).success, false);
    }
});
