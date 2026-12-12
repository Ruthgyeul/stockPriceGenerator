import type { StockPriceOptions, StockPriceResult } from '../types';
import { resolveOptions } from './options';
import { validateOptions } from './validate';
import { createPriceEngine } from './engine';
import { createCalendar, generateTimestamps } from '../calendar/calendar';

/**
 * Generates a whole price series at once.
 *
 * @param options - Series options; only `startPrice` is required.
 * @returns The prices, the last price, the price before it, and, when `startDate`
 *   is set, the timestamp of every price.
 * @throws StockPriceOptionsError when an option is invalid.
 *
 * @example
 * ```ts
 * const { data } = getStockPrices({ startPrice: 10000, length: 30, seed: 1 });
 * ```
 */
export function getStockPrices(options: StockPriceOptions): StockPriceResult {
    validateOptions(options);
    const resolved = resolveOptions(options);
    const engine = createPriceEngine(resolved);

    let currentPrice = engine.startPrice();
    const data: number[] = [currentPrice];

    for (let tick = 1; tick < resolved.length; tick++) {
        currentPrice = engine.nextPrice(currentPrice, tick);
        data.push(currentPrice);
    }

    const result: StockPriceResult = {
        data,
        price: currentPrice,
        previousPrice: data.length > 1 ? data[data.length - 2] : undefined
    };
    if (resolved.startTime !== undefined) {
        const calendar = createCalendar(resolved);
        result.timestamps = generateTimestamps(calendar, resolved.startTime, data.length);
    }
    return result;
}
