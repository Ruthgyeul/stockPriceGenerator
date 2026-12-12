import type { StockPriceOptions, StockPriceResult } from '../types';
import { resolveOptions } from './options';
import { validateOptions } from './validate';
import { createPriceEngine } from './engine';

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
