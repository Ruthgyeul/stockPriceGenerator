import type { TradingHours } from '../types/options';
import type { LocalDateTime } from './timeZone';

const MINUTE_MS = 60_000;
const MINUTES_PER_HOUR = 60;
const TIME_PATTERN = /^(\d{2}):(\d{2})$/;
const END_OF_DAY = '24:00';

/** A daily trading session as milliseconds after local midnight; close is exclusive. */
export interface Session {
    openMs: number;
    closeMs: number;
}

/** Parses `HH:mm` (00:00 to 23:59, or 24:00 for a session that runs to midnight). */
export function parseTime(value: string): number | undefined {
    const match = TIME_PATTERN.exec(value);
    if (!match) return undefined;
    const hours = Number(match[1]);
    const minutes = Number(match[2]);
    if (value !== END_OF_DAY && (hours > 23 || minutes >= MINUTES_PER_HOUR)) return undefined;
    return (hours * MINUTES_PER_HOUR + minutes) * MINUTE_MS;
}

/** Parses trading hours, or returns undefined when they are malformed or close first. */
export function parseSession(hours: TradingHours): Session | undefined {
    const openMs = parseTime(hours.open);
    const closeMs = parseTime(hours.close);
    if (openMs === undefined || closeMs === undefined || openMs >= closeMs) return undefined;
    return { openMs, closeMs };
}

export function isTradingHours(value: unknown): value is TradingHours {
    if (typeof value !== 'object' || value === null) return false;
    const { open, close } = value as Record<string, unknown>;
    return (
        typeof open === 'string' &&
        typeof close === 'string' &&
        parseSession({ open, close }) !== undefined
    );
}

/** Milliseconds after local midnight. */
export function timeOfDay(local: LocalDateTime): number {
    return (
        ((local.hour * MINUTES_PER_HOUR + local.minute) * 60 + local.second) * 1000 +
        local.millisecond
    );
}

/** The same local day at `ms` after midnight. */
export function atTimeOfDay(local: LocalDateTime, ms: number): LocalDateTime {
    const totalMinutes = Math.floor(ms / MINUTE_MS);
    return {
        ...local,
        hour: Math.floor(totalMinutes / MINUTES_PER_HOUR),
        minute: totalMinutes % MINUTES_PER_HOUR,
        second: 0,
        millisecond: 0
    };
}
