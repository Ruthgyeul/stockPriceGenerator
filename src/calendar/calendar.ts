import { timeframeToMs } from './timeframe';
import type { Timeframe } from './timeframe';

/**
 * Decides when prices happen. `first` maps the requested start to the first valid
 * timestamp and `next` returns the timestamp after a valid one.
 */
export interface TradingCalendar {
    first(start: number): number;
    next(timestamp: number): number;
}

export interface CalendarOptions {
    timeframe: Timeframe;
}

/** A calendar with one price every timeframe, around the clock. */
export function createCalendar({ timeframe }: CalendarOptions): TradingCalendar {
    const stepMs = timeframeToMs(timeframe);
    return {
        first: (start) => start,
        next: (timestamp) => timestamp + stepMs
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
