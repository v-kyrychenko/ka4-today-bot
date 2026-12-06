import {parseJsonFromText} from '#app/shared/utils/json.js';
import {
    BODY_MEASUREMENT_TYPES,
    measurementDraftSchema,
    measurementReplySchema,
    measurementsReplySchema,
    storedMeasurementsSchema,
    type BodyMeasurementType,
    type MeasurementDraft,
} from './bodyMeasurementsModel.js';

export type {MeasurementDraft} from './bodyMeasurementsModel.js';

export function parseMeasurementsReply(text: string): MeasurementDraft[] {
    try {
        const result = measurementsReplySchema.safeParse(parseJsonFromText(text));

        return result.success ? parseMeasurementItems(result.data) : [];
    } catch {
        return [];
    }
}

export function mergeMeasurements(existing: MeasurementDraft[], incoming: MeasurementDraft[]): MeasurementDraft[] {
    const byType = new Map(existing.map((item) => [item.type, item]));
    incoming.forEach((item) => byType.set(item.type, item));

    return BODY_MEASUREMENT_TYPES.flatMap((type) => {
        const measurement = byType.get(type);

        return measurement ? [measurement] : [];
    });
}

export function getMissingTypes(measurements: MeasurementDraft[]): BodyMeasurementType[] {
    const existingTypes = new Set(measurements.map((item) => item.type));

    return BODY_MEASUREMENT_TYPES.filter((type) => !existingTypes.has(type));
}

export function getStoredMeasurements(data: unknown): MeasurementDraft[] {
    const state = storedMeasurementsSchema.safeParse(data);

    if (!state.success) {
        return [];
    }

    return state.data.measurements.flatMap((item) => {
        const result = measurementDraftSchema.safeParse(item);

        return result.success ? [result.data] : [];
    });
}

function parseMeasurementItems(items: unknown[]): MeasurementDraft[] {
    const seenTypes = new Set<BodyMeasurementType>();

    return items.flatMap((item) => {
        const result = measurementReplySchema.safeParse(item);

        if (!result.success || seenTypes.has(result.data.type)) {
            return [];
        }

        seenTypes.add(result.data.type);

        return [result.data];
    });
}
