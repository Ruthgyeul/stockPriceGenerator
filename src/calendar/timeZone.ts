// Wall-clock arithmetic in an IANA time zone using only Intl, so the package keeps zero
// runtime dependencies. UTC takes a fast path because it needs no offset lookups.

/** A wall-clock date and time in some time zone. Months run from 1 to 12. */
export interface LocalDateTime {
    year: number;
    month: number;
    day: number;
    hour: number;
    minute: number;
    second: number;
    millisecond: number;
}

/** Converts between epoch milliseconds and wall-clock time in one time zone. */
export interface Zone {
    toLocal(epochMs: number): LocalDateTime;
    fromLocal(local: LocalDateTime): number;
}

export const UTC = 'UTC';

const SECOND_MS = 1000;

export function isValidTimeZone(timeZone: string): boolean {
    try {
        new Intl.DateTimeFormat('en-US', { timeZone });
        return true;
    } catch {
        return false;
    }
}

function utcFromLocal(local: LocalDateTime): number {
    return Date.UTC(
        local.year,
        local.month - 1,
        local.day,
        local.hour,
        local.minute,
        local.second,
        local.millisecond
    );
}

function localFromUtc(epochMs: number): LocalDateTime {
    const date = new Date(epochMs);
    return {
        year: date.getUTCFullYear(),
        month: date.getUTCMonth() + 1,
        day: date.getUTCDate(),
        hour: date.getUTCHours(),
        minute: date.getUTCMinutes(),
        second: date.getUTCSeconds(),
        millisecond: date.getUTCMilliseconds()
    };
}

const utcZone: Zone = { toLocal: localFromUtc, fromLocal: utcFromLocal };

function createIntlZone(timeZone: string): Zone {
    const format = new Intl.DateTimeFormat('en-US', {
        timeZone,
        hourCycle: 'h23',
        year: 'numeric',
        month: 'numeric',
        day: 'numeric',
        hour: 'numeric',
        minute: 'numeric',
        second: 'numeric'
    });

    const toLocal = (epochMs: number): LocalDateTime => {
        const parts: Record<string, number> = {};
        for (const part of format.formatToParts(epochMs)) {
            if (part.type !== 'literal') parts[part.type] = Number(part.value);
        }
        return {
            year: parts.year ?? 0,
            month: parts.month ?? 1,
            day: parts.day ?? 1,
            hour: parts.hour ?? 0,
            minute: parts.minute ?? 0,
            second: parts.second ?? 0,
            millisecond: ((epochMs % SECOND_MS) + SECOND_MS) % SECOND_MS
        };
    };

    // Offset of local time from UTC at an instant, in milliseconds.
    const offsetAt = (epochMs: number): number => utcFromLocal(toLocal(epochMs)) - epochMs;

    // Guess with the offset at the naive UTC instant, then correct once in case the
    // guess crossed a DST change. Wall times inside a DST gap resolve past the gap.
    const fromLocal = (local: LocalDateTime): number => {
        const naive = utcFromLocal(local);
        const firstOffset = offsetAt(naive);
        const secondOffset = offsetAt(naive - firstOffset);
        return naive - (firstOffset === secondOffset ? firstOffset : secondOffset);
    };

    return { toLocal, fromLocal };
}

export function createZone(timeZone: string): Zone {
    return timeZone === UTC ? utcZone : createIntlZone(timeZone);
}

/** Day of the week of a wall-clock date: 0 is Sunday, 6 is Saturday. */
export function weekdayOf(local: LocalDateTime): number {
    return new Date(Date.UTC(local.year, local.month - 1, local.day)).getUTCDay();
}

/** Moves a wall-clock time by whole calendar days, keeping the time of day. */
export function addLocalDays(local: LocalDateTime, days: number): LocalDateTime {
    const date = new Date(Date.UTC(local.year, local.month - 1, local.day + days));
    return {
        ...local,
        year: date.getUTCFullYear(),
        month: date.getUTCMonth() + 1,
        day: date.getUTCDate()
    };
}

/** Formats the date part as YYYY-MM-DD. */
export function dateKey(local: LocalDateTime): string {
    const pad = (value: number, width: number) => String(value).padStart(width, '0');
    return `${pad(local.year, 4)}-${pad(local.month, 2)}-${pad(local.day, 2)}`;
}

export function startOfDay(local: LocalDateTime): LocalDateTime {
    return { ...local, hour: 0, minute: 0, second: 0, millisecond: 0 };
}
