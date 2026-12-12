import type { DayKey } from '../calendar/clock';
import type { PriceBounds } from './pipeline';

/**
 * Tracks the reference price of a daily price limit: the previous day's close, or the
 * start price on the first day. Ticks must be visited in order.
 */
export interface PriceLimit {
    /** Records the start price and the day it falls on. */
    start(price: number, day: DayKey): void;
    /** The band a price on `day` must stay in, given the price before it. */
    bandAt(day: DayKey, previousPrice: number): PriceBounds;
}

/**
 * Creates a limit of `fraction` around the reference price, e.g. 0.3 for +/-30%. The
 * band is rounded inward to `decimals` so rounding an output cannot leave it.
 */
export function createPriceLimit(fraction: number, decimals: number): PriceLimit {
    const scale = 10 ** decimals;
    // toPrecision drops float noise such as 10000 * 0.7 * 100 = 700000.0000000001,
    // which would otherwise round the band one unit inward.
    const scaled = (price: number): number => Number((price * scale).toPrecision(12));
    let referencePrice = 0;
    let currentDay: DayKey | undefined;

    return {
        start(price, day) {
            referencePrice = price;
            currentDay = day;
        },
        bandAt(day, previousPrice) {
            if (day !== currentDay) {
                referencePrice = previousPrice;
                currentDay = day;
            }
            return {
                min: Math.ceil(scaled(referencePrice * (1 - fraction))) / scale,
                max: Math.floor(scaled(referencePrice * (1 + fraction))) / scale
            };
        }
    };
}

/** Clamps a price into a band. */
export function clampToBand(price: number, band: PriceBounds): number {
    return Math.min(Math.max(price, band.min), band.max);
}

/**
 * The tighter of two bounds. Fixed bounds win when the two do not overlap, since
 * min and max are hard limits set by the caller.
 */
export function intersectBounds(
    fixed: PriceBounds | undefined,
    band: PriceBounds | undefined
): PriceBounds | undefined {
    if (!band) return fixed;
    if (!fixed) return band;
    const min = Math.max(fixed.min, band.min);
    const max = Math.min(fixed.max, band.max);
    return min <= max ? { min, max } : fixed;
}
