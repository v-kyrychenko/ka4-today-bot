import {z} from 'zod';
import {TELEGRAM_MINI_APP_INIT_DATA_MAX_LENGTH} from '#app/app/config/constants.js';
import {I18N_KEYS} from '#app/shared/i18n/i18nKeys.js';
import {toIsoDate} from '#app/shared/utils/dateUtils.js';

export const CONVERSATION_TYPE_BODY_MEASUREMENTS = 'BODY_MEASUREMENTS';

export interface BodyMeasurement {
    id: number;
    clientId: number;
    createdAt: string;
    amount: number;
    type: BodyMeasurementType;
    unitKey: string;
}

export interface BodyMeasurementCreateInput {
    clientId: number;
    createdAt: string;
    amount: number;
    type: BodyMeasurementType;
    unitKey: string;
}

export interface BodyMeasurementSummary {
    id: number;
    clientId: number;
    createdAt: string;
    periodStart: string;
    periodEnd: string;
    dataHash: string;
    summaryText: string;
    summaryPng: Buffer;
}

export interface BodyMeasurementSummaryCreateInput {
    clientId: number;
    periodStart: string;
    periodEnd: string;
    dataHash: string;
    summaryText: string;
    summaryPng: Buffer;
}

export enum BodyMeasurementType {
    WEIGHT = 'WEIGHT',
    WAIST = 'WAIST',
    CHEST = 'CHEST',
    HIPS = 'HIPS',
    THIGH = 'THIGH',
    //CALF = 'CALF',
    BICEPS = 'BICEPS',
}

export enum TrendDirection {
    UP = 'UP',
    DOWN = 'DOWN',
    NEUTRAL = 'NEUTRAL',
}

export const MAX_MEASUREMENT_VALUE = 9999.9;

export const measurementDraftSchema = z.object({
    type: z.enum(BodyMeasurementType),
    value: z.number().positive().max(MAX_MEASUREMENT_VALUE),
    unit: z.string(),
})
    .refine((item) => item.unit === getExpectedBodyMeasurementUnit(item.type), {
        message: 'Measurement unit must match its type',
        path: ['unit'],
    });

export const measurementReplySchema = z.object({
    type: z.string().trim().toUpperCase().pipe(z.enum(BodyMeasurementType)),
    value: z.number()
        .positive()
        .max(MAX_MEASUREMENT_VALUE)
        .transform((value) => Math.round(value * 10) / 10),
    unit: z.unknown()
        .optional()
        .transform((value) => (typeof value === 'string' ? value.trim().toLowerCase() : undefined)),
})
    .transform((item) => ({
        ...item,
        unit: item.unit ?? getExpectedBodyMeasurementUnit(item.type),
    }))
    .pipe(measurementDraftSchema);

export const measurementsReplySchema = z.union([
    z.array(z.unknown()),
    z.object({measurements: z.array(z.unknown())}).transform((value) => value.measurements),
]);

export const storedMeasurementsSchema = z.object({measurements: z.array(z.unknown())});

const measurementRequestSchema = z.strictObject({
    ...measurementDraftSchema.shape,
    value: measurementDraftSchema.shape.value.refine(hasSingleDecimalPlace, {
        message: 'Measurement value must have at most 1 decimal place',
    }),
})
    .refine((item) => item.unit === getExpectedBodyMeasurementUnit(item.type), {
        message: 'Measurement unit must match its type',
        path: ['unit'],
    });

export const bodyMeasurementsRequestSchema = z.strictObject({
    initData: z.string().trim().min(1).max(TELEGRAM_MINI_APP_INIT_DATA_MAX_LENGTH),
    measuredAt: z.string()
        .trim()
        .pipe(z.iso.date())
        .refine((value) => value <= toIsoDate(new Date()), {
            message: "Field 'measuredAt' must be today or earlier",
        }),
    measurements: z.array(measurementRequestSchema)
        .min(1)
        .refine((items) => new Set(items.map((item) => item.type)).size === items.length, {
            message: 'Measurement types must be unique',
        }),
});

export type MeasurementDraft = z.infer<typeof measurementDraftSchema>;
export type BodyMeasurementsRequest = z.infer<typeof bodyMeasurementsRequestSchema>;

function hasSingleDecimalPlace(value: number): boolean {
    return Math.abs(value * 10 - Math.round(value * 10)) < Number.EPSILON * 10;
}

export const BODY_MEASUREMENT_TYPES = [
    BodyMeasurementType.WEIGHT,
    BodyMeasurementType.WAIST,
    BodyMeasurementType.CHEST,
    BodyMeasurementType.HIPS,
    BodyMeasurementType.THIGH,
    //BodyMeasurementType.CALF,
    BodyMeasurementType.BICEPS,
] as const satisfies readonly BodyMeasurementType[];

export const BODY_MEASUREMENT_METRIC_I18N_KEYS = {
    [BodyMeasurementType.WEIGHT]: I18N_KEYS.telegram.progress.metric.weight,
    [BodyMeasurementType.WAIST]: I18N_KEYS.telegram.progress.metric.waist,
    [BodyMeasurementType.CHEST]: I18N_KEYS.telegram.progress.metric.chest,
    [BodyMeasurementType.HIPS]: I18N_KEYS.telegram.progress.metric.hips,
    [BodyMeasurementType.THIGH]: I18N_KEYS.telegram.progress.metric.thigh,
    //[BodyMeasurementType.CALF]: I18N_KEYS.telegram.progress.metric.calf,
    [BodyMeasurementType.BICEPS]: I18N_KEYS.telegram.progress.metric.biceps,
} as const satisfies Record<BodyMeasurementType, string>;

export function getExpectedBodyMeasurementUnit(type: BodyMeasurementType): string {
    return type === BodyMeasurementType.WEIGHT ? 'kg' : 'cm';
}

//TODO trend should be user oriented, should be moved to DB (client.goals)
export const BODY_MEASUREMENT_TREND_CONFIG = {
    [BodyMeasurementType.WEIGHT]: TrendDirection.DOWN,
    [BodyMeasurementType.WAIST]: TrendDirection.DOWN,
    [BodyMeasurementType.CHEST]: TrendDirection.UP,
    [BodyMeasurementType.HIPS]: TrendDirection.DOWN,
    [BodyMeasurementType.THIGH]: TrendDirection.DOWN,
    //[BodyMeasurementType.CALF]: TrendDirection.UP,
    [BodyMeasurementType.BICEPS]: TrendDirection.UP,
} as const;
