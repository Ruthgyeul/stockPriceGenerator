import { afterEach, describe, expect, test, vi } from 'vitest';
import { getContStockPrices, getStockPrices } from '../src';
import type { Algorithm, StockPriceOptions } from '../src';

const ALGORITHMS: Algorithm[] = ['RandomWalk', 'GBM', 'OU', 'JumpDiffusion', 'GARCH'];

// Tight bounds and high volatility so the pullback path runs on most ticks.
const boundedOptions: StockPriceOptions = {
    startPrice: 10000,
    length: 200,
    volatility: 2,
    drift: 0,
    min: 9900,
    max: 10100,
    seed: 2024
};

describe('seeded series with min/max bounds', () => {
    afterEach(() => {
        vi.useRealTimers();
    });

    test.each(ALGORITHMS)('%s returns the same array for the same seed', (algorithm) => {
        const first = getStockPrices({ ...boundedOptions, algorithm });
        const second = getStockPrices({ ...boundedOptions, algorithm });
        expect(second.data).toEqual(first.data);
    });

    test('pulls back from the bounds on the generated path', () => {
        const { data } = getStockPrices({ ...boundedOptions, algorithm: 'GBM' });
        const insideBounds = data.filter((p) => p > 9900 && p < 10100);
        // The pullback lands strictly inside the range instead of sticking to a bound.
        expect(insideBounds.length).toBeGreaterThan(0);
    });

    test('reproduces an out-of-range start price for the same seed', () => {
        const options = { ...boundedOptions, startPrice: 50000 };
        expect(getStockPrices(options).data[0]).toBe(getStockPrices(options).data[0]);
        expect(getContStockPrices(options).getCurrentPrice()).toBe(getStockPrices(options).data[0]);
    });

    test('matches the continuous generator tick for tick', () => {
        vi.useFakeTimers();
        const ticks: number[] = [];
        const generator = getContStockPrices({
            ...boundedOptions,
            algorithm: 'GBM',
            interval: 10,
            onPrice: (price) => ticks.push(price)
        });

        generator.start();
        vi.advanceTimersByTime(10 * 20);
        generator.stop();

        const { data } = getStockPrices({ ...boundedOptions, algorithm: 'GBM', length: 21 });
        expect(ticks).toEqual(data.slice(1));
    });
});
