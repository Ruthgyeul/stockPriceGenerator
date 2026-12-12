import { afterEach, describe, expect, it, vi } from 'vitest';
import {
    getCandles,
    getContStockPrices,
    getStockPrices,
    iteratePrices,
    StockPriceOptionsError
} from '../../src';
import { pinEndPrice } from '../../src/scenarios/endPrice';
import { toTickSizeFunction } from '../../src/format/tickSize';

describe('endPrice', () => {
    afterEach(() => {
        vi.useRealTimers();
    });

    it('ends the series at endPrice and keeps the start price', () => {
        const { data, price } = getStockPrices({
            startPrice: 100,
            length: 250,
            seed: 5,
            volatility: 0.4,
            endPrice: 150
        });
        expect(data[0]).toBe(100);
        expect(price).toBe(150);
        expect(data[data.length - 1]).toBe(150);
    });

    it('keeps the step-to-step randomness of the path', () => {
        const options = { startPrice: 100, length: 200, seed: 8, volatility: 0.5, decimals: 8 };
        const free = getStockPrices(options).data;
        const pinned = getStockPrices({ ...options, endPrice: 80 }).data;
        const logReturns = (prices: number[]) =>
            prices.slice(1).map((p, i) => Math.log(p / (prices[i] ?? p)));
        const shift = Math.log(80 / (free[free.length - 1] ?? 1)) / (free.length - 1);
        logReturns(pinned).forEach((r, i) => {
            expect(r).toBeCloseTo((logReturns(free)[i] ?? 0) + shift, 6);
        });
    });

    it('keeps pinned prices on the tick grid and inside the bounds', () => {
        const { data } = getStockPrices({
            startPrice: 10_000,
            length: 100,
            seed: 2,
            volatility: 0.8,
            tickSize: 'KRX',
            min: 9_000,
            max: 12_000,
            endPrice: 11_500
        });
        expect(data[data.length - 1]).toBe(11_500);
        const krxTick = toTickSizeFunction('KRX');
        for (const price of data) {
            expect(price).toBeGreaterThanOrEqual(9_000);
            expect(price).toBeLessThanOrEqual(12_000);
            expect(price % krxTick(price)).toBe(0);
        }
    });

    it('closes the last candle at endPrice', () => {
        const { candles } = getCandles({
            startPrice: 50,
            length: 30,
            seed: 4,
            endPrice: 65,
            startDate: '2026-01-05'
        });
        expect(candles[0]?.open).toBe(50);
        expect(candles[candles.length - 1]?.close).toBe(65);
        candles.slice(1).forEach((c, i) => expect(c.open).toBe(candles[i]?.close));
        expect(candles[1]?.timestamp).toBe(Date.UTC(2026, 0, 6));
    });

    it.each([
        [{ delisting: true }],
        [{ dailyPriceLimit: 0.3 }],
        [{ startPrice: 0 }],
        [{ min: 120 }],
        [{ max: 90 }]
    ])('rejects endPrice with %o', (extra) => {
        expect(() => getStockPrices({ startPrice: 100, endPrice: 110, ...extra })).toThrow(
            expect.objectContaining({ code: 'CONFLICTING_OPTIONS' }) as Error
        );
    });

    it.each([0, -5, Number.NaN])('rejects endPrice %o', (endPrice) => {
        expect(() => getStockPrices({ startPrice: 100, endPrice })).toThrow(StockPriceOptionsError);
    });

    it('is rejected by the APIs that produce prices one at a time', () => {
        expect(() => getContStockPrices({ startPrice: 100, endPrice: 110 })).toThrow(
            expect.objectContaining({ option: 'endPrice' }) as Error
        );
        expect(() =>
            iteratePrices({ startPrice: 100, endPrice: 110 } as Parameters<typeof iteratePrices>[0])
        ).toThrow(expect.objectContaining({ option: 'endPrice' }) as Error);
    });
});

describe('pinEndPrice', () => {
    it('spreads the gap evenly in log space', () => {
        expect(pinEndPrice([100, 100, 100], 400)).toEqual([100, 200, 400]);
    });

    it('falls back to a linear correction when the path touches 0', () => {
        expect(pinEndPrice([10, 0, 4], 8)).toEqual([10, 2, 8]);
    });

    it('returns short paths unchanged', () => {
        expect(pinEndPrice([100], 50)).toEqual([100]);
        expect(pinEndPrice([], 50)).toEqual([]);
    });
});
