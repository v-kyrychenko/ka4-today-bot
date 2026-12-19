export enum BodyMeasurementType {
    WEIGHT = 'WEIGHT',
    WAIST = 'WAIST',
    CHEST = 'CHEST',
    HIPS = 'HIPS',
    THIGH = 'THIGH',
    BICEPS = 'BICEPS',
}

export interface BodyMeasurementCreateInput {
    clientId: number;
    createdAt: string;
    amount: number;
    type: BodyMeasurementType;
    unitKey: string;
}

export interface BodyMeasurement extends BodyMeasurementCreateInput {
    id: number;
}

export function getExpectedBodyMeasurementUnit(type: BodyMeasurementType): string {
    return type === BodyMeasurementType.WEIGHT ? 'kg' : 'cm';
}
