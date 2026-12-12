import { describe, expect, it } from 'vitest';
import { getCandles, getStockPrices, StockPriceOptionsError } from '../../src';

describe('getCandles', () => {
    it('returns length candles that chain open to the previous close', () => {
        const { candles } = getCandles({ startPrice: 100, length: 30, seed: 1 });
        expect(candles).toHaveLength(30);
        expect(candles[0]?.open).toBe(100);
        candles.slice(1).forEach((candle, i) => {
            expect(candle.open).toBe(candles[i]?.close);
        });
    });

    it('keeps open and close between low and high', () => {
        const { candles } = getCandles({ startPrice: 100, length: 200, seed: 2, volatility: 0.6 });
        for (const { open, high, low, close } of candles) {
            expect(low).toBeLessThanOrEqual(Math.min(open, close));
            expect(high).toBeGreaterThanOrEqual(Math.max(open, close));
        }
        // With 20 steps per candle, most candles have wicks beyond open and close.
        const withWicks = candles.filter(
            (c) => c.high > Math.max(c.open, c.close) || c.low < Math.min(c.open, c.close)
        );
        expect(withWicks.length).toBeGreaterThan(candles.length / 2);
    });

    it('is reproducible for a seed', () => {
        const options = { startPrice: 50, length: 40, seed: 77, algorithm: 'GBM' as const };
        expect(getCandles(options)).toEqual(getCandles(options));
    });

    it('matches the price series when each candle has one step', () => {
        const options = { startPrice: 100, length: 25, seed: 6, algorithm: 'GBM' as const };
        const { data } = getStockPrices({ ...options, length: 26 });
        const { candles } = getCandles({ ...options, subSteps: 1 });
        expect(candles.map((c) => c.close)).toEqual(data.slice(1));
    });

    it('keeps the volatility of closes independent of subSteps', () => {
        const closeVolatility = (subSteps: number) => {
            const { candles } = getCandles({
                startPrice: 100,
                length: 3000,
                seed: 12,
                algorithm: 'GBM',
                volatility: 0.4,
                drift: 0,
                decimals: 8,
                subSteps
            });
            const returns = candles.map((c) => Math.log(c.close / c.open));
            return Math.sqrt(returns.reduce((s, r) => s + r * r, 0) / returns.length);
        };
        expect(closeVolatility(50) / closeVolatility(1)).toBeCloseTo(1, 1);
    });

    it('timestamps each candle at its start', () => {
        const { candles } = getCandles({
            startPrice: 100,
            length: 3,
            seed: 1,
            startDate: '2026-01-02T00:00:00Z',
            skipWeekends: true
        });
        expect(candles.map((c) => new Date(c.timestamp ?? 0).toISOString())).toEqual([
            '2026-01-02T00:00:00.000Z',
            '2026-01-05T00:00:00.000Z',
            '2026-01-06T00:00:00.000Z'
        ]);
    });

    it('omits timestamps without startDate', () => {
        const { candles } = getCandles({ startPrice: 100, length: 2 });
        expect(candles[0]).not.toHaveProperty('timestamp');
    });

    it('applies tick sizes and daily limits to every price in the candle', () => {
        const { candles } = getCandles({
            startPrice: 10_000,
            length: 100,
            seed: 3,
            volatility: 6,
            tickSize: 'KRX',
            dailyPriceLimit: 0.3
        });
        for (const { open, high, low, close } of candles) {
            for (const price of [high, low, close]) {
                expect(price).toBeLessThanOrEqual(open * 1.3 + 1e-9);
                expect(price).toBeGreaterThanOrEqual(open * 0.7 - 1e-9);
                expect(Number.isInteger(price)).toBe(true);
            }
        }
    });

    it.each([0, 1.5, 1001, Number.NaN])('rejects subSteps %o', (subSteps) => {
        expect(() => getCandles({ startPrice: 100, subSteps })).toThrow(StockPriceOptionsError);
    });

    it('rejects more simulated steps than the length cap', () => {
        expect(() => getCandles({ startPrice: 100, length: 1_000_000, subSteps: 11 })).toThrow(
            expect.objectContaining({ option: 'length' }) as Error
        );
    });
});
