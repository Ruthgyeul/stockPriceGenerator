import type { ResolvedOptions } from '../core/options';
import { createCalendar } from './calendar';
import type { TradingCalendar } from './calendar';
import { barsPerTradingDay } from './stepsPerYear';
import { createZone, dateKey } from './timeZone';

/** Identifies a trading day; two ticks on the same day share the same key. */
export type DayKey = number | string;

/**
 * Tells the engine when each tick happens. Ticks are read in increasing order (the
 * same tick may be read again), which lets timestamps be computed incrementally.
 */
export interface Clock {
    /** Epoch milliseconds of the tick, or undefined when no startDate was given. */
    timestampAt(tick: number): number | undefined;
    /** The trading day the tick falls on. */
    dayAt(tick: number): DayKey;
}

function createCalendarClock(options: ResolvedOptions, startTime: number): Clock {
    const calendar: TradingCalendar = createCalendar(options);
    const zone = createZone(options.timeZone);
    let lastTick = 0;
    let lastTimestamp = calendar.first(startTime);

    const timestampAt = (tick: number): number => {
        if (tick < lastTick) {
            throw new RangeError(
                `Clock ticks must be read in order (got ${tick} after ${lastTick})`
            );
        }
        while (lastTick < tick) {
            lastTimestamp = calendar.next(lastTimestamp);
            lastTick += 1;
        }
        return lastTimestamp;
    };

    return {
        timestampAt,
        dayAt: (tick) => dateKey(zone.toLocal(timestampAt(tick)))
    };
}

// Without timestamps, days are counted in bars from the start of the series, which
// is taken to be the start of a trading day.
function createBarClock(options: ResolvedOptions): Clock {
    const barsPerDay = barsPerTradingDay(options.timeframe, options.session);
    return {
        timestampAt: () => undefined,
        dayAt: (tick) => Math.floor(tick / barsPerDay)
    };
}

export function createClock(options: ResolvedOptions): Clock {
    return options.startTime === undefined
        ? createBarClock(options)
        : createCalendarClock(options, options.startTime);
}
