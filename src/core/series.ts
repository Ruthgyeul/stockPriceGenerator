import type { StockPriceOptions } from '../types/options';
import type { StockPriceResult } from '../types/result';
import { resolveOptions } from './options';
import { validateOptions } from './validate';
import { createPriceEngine } from './engine';
import { pinEndPrice } from '../scenarios/endPrice';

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

    const withTimestamps = resolved.startTime !== undefined;
    const first = engine.first();
    let currentPrice = first.price;
    let data: number[] = [currentPrice];
    const timestamps: number[] = [];
    if (first.timestamp !== undefined) timestamps.push(first.timestamp);

    for (let tick = 1; tick < resolved.length; tick++) {
        const point = engine.next(currentPrice, tick);
        currentPrice = point.price;
        data.push(currentPrice);
        if (point.timestamp !== undefined) timestamps.push(point.timestamp);
    }

    if (resolved.endPrice !== undefined) {
        data = pinEndPrice(data, resolved.endPrice).map((price) => engine.format(price));
        currentPrice = data[data.length - 1] ?? currentPrice;
    }

    const result: StockPriceResult = {
        data,
        price: currentPrice,
        previousPrice: data.length > 1 ? data[data.length - 2] : undefined
    };
    if (withTimestamps) result.timestamps = timestamps;
    return result;
}
