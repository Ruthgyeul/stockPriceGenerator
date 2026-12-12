import type { DateInput } from '../types/options';

/**
 * Converts a date input to epoch milliseconds, or NaN when it does not name a valid
 * point in time. Strings are parsed by `Date`, so ISO 8601 strings are the safe choice.
 */
export function toEpochMs(input: DateInput): number {
    if (input instanceof Date) return input.getTime();
    if (typeof input === 'number') return Number.isFinite(input) ? input : Number.NaN;
    return Date.parse(input);
}

export function isDateInput(value: unknown): value is DateInput {
    return (
        value instanceof Date ||
        typeof value === 'number' ||
        (typeof value === 'string' && value.length > 0)
    );
}
