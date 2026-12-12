import type { PriceTick } from '../types/tick';
import type { ResolvedOptions } from './options';
import { createPriceEngine } from './engine';
import type { PricePoint } from './engine';
import { roundToDecimals } from '../format/decimals';

/** Percentages are a ratio times this. */
const PERCENT = 100;

/**
 * Produces consecutive price ticks from resolved options. Every API that emits prices
 * one at a time (the continuous generator, iterators, and streams) reads this, so they
 * all agree with getStockPrices for a seed.
 */
export interface TickSource {
    /** The start price as tick 0. Call once, before `next`. */
    first(): PriceTick;
    /** The tick after the last one returned. */
    next(): PriceTick;
}

/**
 * @param now - Wall clock used for timestamps when there is no `startDate`; leave it
 *   out to omit those timestamps.
 */
export function createTickSource(options: ResolvedOptions, now?: () => number): TickSource {
    const engine = createPriceEngine(options);
    let tick = 0;
    let price = 0;

    const toTick = (point: PricePoint, previousPrice: number | undefined): PriceTick => {
        const change =
            previousPrice === undefined
                ? 0
                : roundToDecimals(point.price - previousPrice, options.decimals);
        const result: PriceTick = {
            price: point.price,
            previousPrice,
            change,
            changePercent: previousPrice ? (change / previousPrice) * PERCENT : 0,
            tick
        };
        const timestamp = point.timestamp ?? now?.();
        if (timestamp !== undefined) result.timestamp = timestamp;
        return result;
    };

    return {
        first() {
            const point = engine.first();
            price = point.price;
            return toTick(point, undefined);
        },
        next() {
            tick += 1;
            const previousPrice = price;
            const point = engine.next(previousPrice, tick);
            price = point.price;
            return toTick(point, previousPrice);
        }
    };
}
