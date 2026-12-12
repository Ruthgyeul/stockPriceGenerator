import type { DateInput } from '../types/options';
import { toEpochMs } from './dateInput';
import { dateKey } from './timeZone';
import type { Zone } from './timeZone';

const DATE_KEY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Whether a string is a real calendar date written as YYYY-MM-DD. */
export function isDateKey(value: string): boolean {
    const match = DATE_KEY_PATTERN.exec(value);
    if (!match) return false;
    const [, year, month, day] = match.map(Number);
    if (year === undefined || month === undefined || day === undefined) return false;
    const date = new Date(Date.UTC(year, month - 1, day));
    return date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

/** Whether a value can be used as a holiday: a YYYY-MM-DD string, Date, or epoch ms. */
export function isHolidayInput(value: unknown): value is DateInput {
    if (typeof value === 'string') return isDateKey(value);
    if (value instanceof Date || typeof value === 'number') {
        return !Number.isNaN(toEpochMs(value));
    }
    return false;
}

/**
 * Normalizes holidays to YYYY-MM-DD keys in the calendar's time zone. Strings are
 * taken as local dates; Dates and epoch ms name the local day they fall on.
 */
export function toHolidaySet(holidays: readonly DateInput[], zone: Zone): Set<string> {
    const keys = new Set<string>();
    for (const holiday of holidays) {
        keys.add(typeof holiday === 'string' ? holiday : dateKey(zone.toLocal(toEpochMs(holiday))));
    }
    return keys;
}
