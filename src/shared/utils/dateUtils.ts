export function parseIsoDate(isoDate: string): Date {
    return new Date(`${isoDate}T00:00:00.000Z`);
}

export function toIsoDate(date: Date): string {
    return date.toISOString()
        .slice(0, 10);
}

export function toIsoDateInTimeZone(date: Date, timeZone: string): string {
    return toPlainDateTimeInTimeZone(date, timeZone)
        .toPlainDate()
        .toString();
}

export function minusDays(date: Date, days: number): Date {
    const result = new Date(date);
    result.setUTCDate(result.getUTCDate() - days);

    return result;
}

export function toTimestampInTimeZone(date: Date, timeZone: string): string {
    return toPlainDateTimeInTimeZone(date, timeZone)
        .toString({fractionalSecondDigits: 3})
        .replace('T', ' ');
}

export function nowIso(): string {
    return new Date()
        .toISOString();
}

function toPlainDateTimeInTimeZone(date: Date, timeZone: string): Temporal.PlainDateTime {
    return Temporal.Instant.fromEpochMilliseconds(date.getTime())
        .toZonedDateTimeISO(timeZone)
        .toPlainDateTime();
}
