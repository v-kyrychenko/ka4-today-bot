import {z} from 'zod';
import {parseEnvironment} from './getEnvVar.js';

export const workoutGenerationEnvironmentSchema = z.object({
    WORKOUT_GENERATION_HORIZON_DAYS: z.coerce.number().int().positive().default(14),
});

export const {WORKOUT_GENERATION_HORIZON_DAYS} = parseEnvironment(workoutGenerationEnvironmentSchema);
