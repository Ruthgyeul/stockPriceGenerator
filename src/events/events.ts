import type { DateInput } from '../types/options';
import { toEpochMs } from '../calendar/dateInput';

/**
 * When an event happens: `at` is the index of the affected period (the index in
 * `data` for a series, so from 1, or the candle index), and `date` is the first period
 * at or after that time, which needs `startDate`. Give exactly one of them.
 */
export interface EventTiming {
    at?: number;
    date?: DateInput;
}

/** A one-off jump, such as an earnings surprise: `change: -0.2` moves the price -20%. */
export interface ShockEvent extends EventTiming {
    type: 'shock';
    change: number;
}

/** A trading halt: the price stays unchanged for `duration` periods. */
export interface HaltEvent extends EventTiming {
    type: 'halt';
    duration: number;
}

/** A scheduled market event. */
export type PriceEvent = ShockEvent | HaltEvent;

/** What the events do to one tick. */
export interface EventEffect {
    /** Factor applied to the model's price; 1 when no shock fires on this tick. */
    multiplier: number;
    /** Whether trading is halted, so the price must not move. */
    halted: boolean;
}

/** Tells the engine, period by period, which events apply. Periods must not decrease. */
export interface EventSchedule {
    effectAt(period: number, timestamp: number | undefined): EventEffect;
}

interface PendingEvent {
    event: PriceEvent;
    time: number | undefined;
}

const NO_EFFECT: EventEffect = { multiplier: 1, halted: false };

function hasFired({ event, time }: PendingEvent, period: number, timestamp?: number): boolean {
    if (event.at !== undefined) return event.at === period;
    return time !== undefined && timestamp !== undefined && timestamp >= time;
}

export function createEventSchedule(events: readonly PriceEvent[]): EventSchedule | undefined {
    if (events.length === 0) return undefined;

    let pending: PendingEvent[] = events.map((event) => ({
        event,
        time: event.date === undefined ? undefined : toEpochMs(event.date)
    }));
    let lastPeriod = -1;
    let haltedUntil = -1;

    return {
        effectAt(period, timestamp) {
            // Events fire once, on the first tick of their period.
            if (period === lastPeriod) {
                return period < haltedUntil ? { multiplier: 1, halted: true } : NO_EFFECT;
            }
            lastPeriod = period;

            let multiplier = 1;
            const firing = pending.filter((item) => hasFired(item, period, timestamp));
            pending = pending.filter((item) => !firing.includes(item));
            for (const { event } of firing) {
                if (event.type === 'shock') multiplier *= 1 + event.change;
                else haltedUntil = Math.max(haltedUntil, period + event.duration);
            }
            return { multiplier, halted: period < haltedUntil };
        }
    };
}
