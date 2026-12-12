import type { StockPriceOptions, StockPriceResult } from '../types';
import { resolveOptions } from './options';
import { validateOptions } from './validate';
import { createPriceEngine } from './engine';

/**
 * Generates a whole price series at once.
 *
 * @param options - Series options; only `startPrice` is required.
 * @returns The prices, the last price, and the price before it.
 * @throws Error when `startPrice`, `length`, `min`/`max`, or `volatility` is invalid.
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

    return {
        data,
        price: currentPrice,
        previousPrice: data.length > 1 ? data[data.length - 2] : undefined
    };
}
