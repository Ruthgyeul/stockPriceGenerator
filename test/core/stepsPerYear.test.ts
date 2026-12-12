import { describe, expect, test } from 'vitest';
import { getStockPrices } from '../../src';

function logReturnSd(data: number[]): number {
    const returns = data.slice(1).map((price, i) => Math.log(price / data[i]!));
    const mean = returns.reduce((sum, r) => sum + r, 0) / returns.length;
    return Math.sqrt(returns.reduce((sum, r) => sum + (r - mean) ** 2, 0) / (returns.length - 1));
}

describe('stepsPerYear', () => {
    const base = {
        startPrice: 1_000_000,
        length: 5_000,
        volatility: 0.4,
        algorithm: 'GBM'
    } as const;

    test('defaults to daily steps', () => {
        expect(getStockPrices({ ...base, seed: 1 }).data).toEqual(
            getStockPrices({ ...base, seed: 1, stepsPerYear: 365 }).data
        );
    });

    test('scales the per-step volatility by sqrt(1 / stepsPerYear)', () => {
        const daily = logReturnSd(getStockPrices({ ...base, seed: 2 }).data);
        const hourly = logReturnSd(
            getStockPrices({ ...base, seed: 2, stepsPerYear: 365 * 24 }).data
        );
        // sqrt(24) ~= 4.9 times smaller moves per hourly step.
        expect(daily / hourly).toBeGreaterThan(4.5);
        expect(daily / hourly).toBeLessThan(5.4);
    });

    test.each([0, -252, Number.NaN])('rejects stepsPerYear = %s', (stepsPerYear) => {
        expect(() => getStockPrices({ startPrice: 100, stepsPerYear })).toThrow(
            expect.objectContaining({ option: 'stepsPerYear' })
        );
    });
});
