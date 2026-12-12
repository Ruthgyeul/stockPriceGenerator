import { describe, expect, test } from 'vitest';
import { getContStockPrices, getStockPrices } from '../../src';
import { applyBounds } from '../../src/constraints/bounds';

describe('one-sided bounds', () => {
    test('accepts min without max as a floor', () => {
        const { data } = getStockPrices({
            startPrice: 10_000,
            length: 500,
            volatility: 1.5,
            drift: -2,
            min: 9_000,
            seed: 3
        });

        expect(Math.min(...data)).toBeGreaterThanOrEqual(9_000);
        // Without a ceiling the price is free to rise well above the floor.
        expect(Math.max(...data)).toBeGreaterThan(9_000);
    });

    test('pulls a price below the floor back by a fraction of the floor', () => {
        // 8_000 + 0.5 * 0.1 * 9_000 = 8_450, then clamped up to the floor.
        expect(applyBounds(8_000, 9_000, Infinity, { next: () => 0.5 })).toBe(9_000);
        // 8_950 + 0.5 * 0.1 * 9_000 = 9_400
        expect(applyBounds(8_950, 9_000, Infinity, { next: () => 0.5 })).toBe(9_400);
    });

    test('keeps a floor with step alignment', () => {
        const { data } = getStockPrices({
            startPrice: 10_000,
            length: 300,
            volatility: 1.5,
            drift: -2,
            min: 9_010,
            step: 25,
            seed: 4
        });

        for (const price of data) {
            expect(price).toBeGreaterThanOrEqual(9_010);
            expect(price % 25).toBe(0);
        }
    });

    test('applies a floor to the start price of a continuous generator', () => {
        expect(getContStockPrices({ startPrice: 100, min: 500, seed: 1 }).getCurrentPrice()).toBe(
            500
        );
    });

    test('still rejects a positive max below min', () => {
        expect(() => getStockPrices({ startPrice: 100, min: 200, max: 150 })).toThrow(
            'min must not be greater than max'
        );
    });
});
