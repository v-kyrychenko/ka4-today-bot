import assert from 'node:assert/strict';
import {test} from 'node:test';
import {loadSourceModule} from '../../../../helpers/loadSourceModule.mjs';

test('the disabled workout logging matcher does not return catalog candidates', async () => {
    const {matchCandidates} = await loadSourceModule(
        'src/modules/telegram/features/workoutLogging/workoutCandidateMatcher.ts',
    );
    const result = await matchCandidates({parsedExercise: {name: 'Bench press', reps: 10, sets: 4, weight: 60}});

    assert.equal(result, null);
});
