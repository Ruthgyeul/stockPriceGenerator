import { describe, expect, it } from 'vitest';
import {
    getStockPrices,
    logReturns,
    maxDrawdown,
    realizedVolatility,
    simpleReturns
} from '../../src';

describe('returns', () => {
    it('computes simple and log returns between consecutive prices', () => {
        const returns = simpleReturns([100, 110, 99]);
        expect(returns).toHaveLength(2);
        expect(returns[0]).toBeCloseTo(0.1, 12);
        expect(returns[1]).toBeCloseTo(-0.1, 12);
        expect(logReturns([100, 200, 100])).toEqual([Math.log(2), Math.log(0.5)]);
    });

    it('returns an empty array for fewer than two prices', () => {
        expect(simpleReturns([])).toEqual([]);
        expect(logReturns([100])).toEqual([]);
    });

    it.each([0, -5, Number.NaN, Number.POSITIVE_INFINITY])('rejects a price of %s', (price) => {
        expect(() => simpleReturns([100, price])).toThrow(RangeError);
        expect(() => logReturns([price, 100])).toThrow(/index 0/);
    });
});

describe('realizedVolatility', () => {
    it('recovers the volatility option of a long seeded GBM series', () => {
        const { data } = getStockPrices({
            startPrice: 100,
            length: 20_000,
            algorithm: 'GBM',
            volatility: 0.3,
            decimals: 8,
            seed: 11
        });
        expect(realizedVolatility(data)).toBeGreaterThan(0.285);
        expect(realizedVolatility(data)).toBeLessThan(0.315);
    });

    it('scales with the steps per year', () => {
        const prices = [100, 101, 99, 102, 100];
        expect(realizedVolatility(prices, 252) / realizedVolatility(prices, 63)).toBeCloseTo(2, 12);
    });

    it('is 0 for a constant growth rate', () => {
        expect(realizedVolatility([100, 200, 400, 800])).toBe(0);
    });

    it('rejects short series and bad steps per year', () => {
        expect(() => realizedVolatility([100, 101])).toThrow(/three prices/);
        expect(() => realizedVolatility([100, 101, 102], 0)).toThrow(/stepsPerYear/);
    });
});

describe('maxDrawdown', () => {
    it('finds the largest fall from a running peak', () => {
        expect(maxDrawdown([100, 120, 90, 130, 104, 110])).toEqual({
            drawdown: 0.25,
            peakIndex: 1,
            troughIndex: 2
        });
    });

    it('measures a later, deeper fall from a newer peak', () => {
        const result = maxDrawdown([100, 90, 150, 60]);
        expect(result.drawdown).toBeCloseTo(0.6, 12);
        expect(result).toMatchObject({ peakIndex: 2, troughIndex: 3 });
    });

    it('is 0 for a series that never falls', () => {
        expect(maxDrawdown([100, 100, 101])).toEqual({ drawdown: 0, peakIndex: 0, troughIndex: 0 });
    });

    it('reaches 1 for a delisted series', () => {
        expect(maxDrawdown([0, 100, 50, 0])).toEqual({ drawdown: 1, peakIndex: 1, troughIndex: 3 });
    });

    it('rejects empty series and invalid prices', () => {
        expect(() => maxDrawdown([])).toThrow(RangeError);
        expect(() => maxDrawdown([100, -1])).toThrow(/index 1/);
    });
});
