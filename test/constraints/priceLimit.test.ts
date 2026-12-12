import { describe, expect, it } from 'vitest';
import { getStockPrices, StockPriceOptionsError } from '../../src';
import { createPriceLimit, intersectBounds } from '../../src/constraints/priceLimit';
import { toTickSizeFunction } from '../../src/format/tickSize';

// Splits a series into days of `barsPerDay` prices.
function days(data: number[], barsPerDay: number): number[][] {
    const result: number[][] = [];
    for (let i = 0; i < data.length; i += barsPerDay) result.push(data.slice(i, i + barsPerDay));
    return result;
}

function expectWithinLimit(data: number[], barsPerDay: number, limit: number): void {
    let reference = data[0] ?? 0;
    for (const day of days(data, barsPerDay)) {
        for (const price of day) {
            expect(price).toBeGreaterThanOrEqual(reference * (1 - limit) - 1e-9);
            expect(price).toBeLessThanOrEqual(reference * (1 + limit) + 1e-9);
        }
        reference = day[day.length - 1] ?? reference;
    }
}

describe('dailyPriceLimit', () => {
    it('limits each daily move to the fraction of the previous close', () => {
        const { data } = getStockPrices({
            startPrice: 10_000,
            length: 300,
            seed: 8,
            volatility: 8,
            dailyPriceLimit: 0.3
        });
        expectWithinLimit(data, 1, 0.3);
        const moves = data.slice(1).map((p, i) => Math.abs(p / (data[i] ?? p) - 1));
        // The volatility is high enough that some days hit the limit.
        expect(Math.max(...moves)).toBeGreaterThan(0.29);
    });

    it('measures intraday bars against the previous day close', () => {
        const { data } = getStockPrices({
            startPrice: 10_000,
            length: 7 * 40,
            seed: 13,
            volatility: 20,
            timeframe: '1h',
            tradingHours: { open: '09:00', close: '15:30' },
            dailyPriceLimit: 0.1
        });
        expectWithinLimit(data, 7, 0.1);
    });

    it('reads day boundaries from timestamps when startDate is set', () => {
        // Hourly bars from 22:00: the day changes after the second bar.
        const options = {
            startPrice: 100,
            length: 4,
            seed: 1,
            volatility: 50,
            timeframe: '1h' as const,
            startDate: '2026-01-05T22:00:00Z',
            dailyPriceLimit: 0.05
        };
        const { data } = getStockPrices(options);
        const [start = 0, , close = 0] = data;
        for (const price of data.slice(0, 2)) {
            expect(Math.abs(price / start - 1)).toBeLessThanOrEqual(0.05 + 1e-9);
        }
        for (const price of data.slice(2)) {
            expect(Math.abs(price / (data[1] ?? 0) - 1)).toBeLessThanOrEqual(0.05 + 1e-9);
        }
        expect(close).toBeGreaterThan(0);
    });

    it('keeps limited prices on the tick grid', () => {
        const { data } = getStockPrices({
            startPrice: 10_000,
            length: 200,
            seed: 21,
            volatility: 8,
            tickSize: 'KRX',
            dailyPriceLimit: 0.3
        });
        expectWithinLimit(data, 1, 0.3);
        const krxTick = toTickSizeFunction('KRX');
        for (const price of data) expect(price % krxTick(price)).toBe(0);
    });

    it('leaves series without a limit unchanged', () => {
        const base = { startPrice: 100, length: 100, seed: 4, volatility: 0.2 };
        expect(getStockPrices({ ...base, dailyPriceLimit: 1 }).data).toEqual(
            getStockPrices(base).data
        );
    });

    it.each([0, -0.1, 1.5, Number.NaN])('rejects dailyPriceLimit %o', (dailyPriceLimit) => {
        expect(() => getStockPrices({ startPrice: 100, dailyPriceLimit })).toThrow(
            StockPriceOptionsError
        );
    });

    it('rejects a daily limit on weekly bars', () => {
        expect(() =>
            getStockPrices({ startPrice: 100, timeframe: '1w', dailyPriceLimit: 0.3 })
        ).toThrow(expect.objectContaining({ code: 'CONFLICTING_OPTIONS' }) as Error);
    });
});

describe('createPriceLimit', () => {
    it('rounds the band inward to the output precision', () => {
        const limit = createPriceLimit(0.3, 0);
        limit.start(10_001, 0);
        expect(limit.bandAt(0, 10_001)).toEqual({ min: 7_001, max: 13_001 });
    });

    it('switches the reference price when the day changes', () => {
        const limit = createPriceLimit(0.1, 2);
        limit.start(100, 'a');
        expect(limit.bandAt('a', 105)).toEqual({ min: 90, max: 110 });
        expect(limit.bandAt('b', 105)).toEqual({ min: 94.5, max: 115.5 });
        expect(limit.bandAt('b', 112)).toEqual({ min: 94.5, max: 115.5 });
    });
});

describe('intersectBounds', () => {
    it('narrows fixed bounds by the band', () => {
        expect(intersectBounds({ min: 50, max: 150 }, { min: 70, max: 130 })).toEqual({
            min: 70,
            max: 130
        });
    });

    it('keeps the fixed bounds when they do not overlap the band', () => {
        expect(intersectBounds({ min: 50, max: 60 }, { min: 70, max: 130 })).toEqual({
            min: 50,
            max: 60
        });
    });

    it('returns whichever side is set', () => {
        expect(intersectBounds(undefined, { min: 1, max: 2 })).toEqual({ min: 1, max: 2 });
        expect(intersectBounds({ min: 1, max: 2 }, undefined)).toEqual({ min: 1, max: 2 });
    });
});
