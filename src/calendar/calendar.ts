import { DAY_MS, timeframeToMs } from './timeframe';
import type { Timeframe } from './timeframe';
import { addLocalDays, createZone, dateKey, startOfDay, weekdayOf } from './timeZone';
import type { LocalDateTime, Zone } from './timeZone';

const SUNDAY = 0;
const SATURDAY = 6;

/**
 * Decides when prices happen. `first` maps the requested start to the first valid
 * timestamp and `next` returns the timestamp after a valid one.
 */
export interface TradingCalendar {
    first(start: number): number;
    next(timestamp: number): number;
}

export interface CalendarConfig {
    timeframe: Timeframe;
    /** IANA time zone that weekends and holidays are read in. */
    timeZone: string;
    skipWeekends: boolean;
    /** Closed dates as YYYY-MM-DD keys in `timeZone`. */
    holidays: ReadonlySet<string>;
}

function createDayFilter(config: CalendarConfig): (local: LocalDateTime) => boolean {
    return (local) => {
        if (config.skipWeekends) {
            const weekday = weekdayOf(local);
            if (weekday === SUNDAY || weekday === SATURDAY) return false;
        }
        return !config.holidays.has(dateKey(local));
    };
}

/**
 * Builds the calendar for a timeframe:
 * - intraday timeframes step in absolute time and jump to the next trading day's
 *   midnight when they land on a closed day;
 * - daily timeframes move one wall-clock day at a time and skip closed days;
 * - longer timeframes (weekly) move whole wall-clock days and are aligned to a
 *   trading day only at the start, so a holiday does not shift later bars.
 */
export function createCalendar(config: CalendarConfig): TradingCalendar {
    const zone: Zone = createZone(config.timeZone);
    const isTradingDay = createDayFilter(config);
    const stepMs = timeframeToMs(config.timeframe);

    // Every finite holiday set leaves open days, so these loops always end.
    const nextTradingDay = (local: LocalDateTime): LocalDateTime => {
        let day = addLocalDays(local, 1);
        while (!isTradingDay(day)) day = addLocalDays(day, 1);
        return day;
    };
    const alignToTradingDay = (timestamp: number): number => {
        const local = zone.toLocal(timestamp);
        return isTradingDay(local) ? timestamp : zone.fromLocal(nextTradingDay(local));
    };

    if (stepMs < DAY_MS) {
        const align = (timestamp: number): number => {
            const local = zone.toLocal(timestamp);
            return isTradingDay(local)
                ? timestamp
                : zone.fromLocal(startOfDay(nextTradingDay(local)));
        };
        return { first: align, next: (timestamp) => align(timestamp + stepMs) };
    }

    if (stepMs === DAY_MS) {
        return {
            first: alignToTradingDay,
            next: (timestamp) => zone.fromLocal(nextTradingDay(zone.toLocal(timestamp)))
        };
    }

    const daysPerStep = Math.round(stepMs / DAY_MS);
    return {
        first: alignToTradingDay,
        next: (timestamp) => zone.fromLocal(addLocalDays(zone.toLocal(timestamp), daysPerStep))
    };
}

/** Generates `count` timestamps (epoch milliseconds) starting at `start`. */
export function generateTimestamps(
    calendar: TradingCalendar,
    start: number,
    count: number
): number[] {
    const timestamps: number[] = [];
    let current = calendar.first(start);
    for (let i = 0; i < count; i++) {
        timestamps.push(current);
        current = calendar.next(current);
    }
    return timestamps;
}
