import { describe, expect, test } from 'vitest';
import { applyStep } from '../src/utils/applyStep';
import { getStockPrices } from '../src';

describe('applyStep', () => {
    test('rounds to the nearest multiple of the step', () => {
        expect(applyStep(10_040, 100)).toBe(10_000);
        expect(applyStep(10_050, 100)).toBe(10_100);
    });

    test('moves a price that rounds past max to the highest multiple inside the bounds', () => {
        expect(applyStep(10_039, 30, { min: 9_960, max: 10_040 })).toBe(10_020);
    });

    test('moves a price that rounds below min to the lowest multiple inside the bounds', () => {
        expect(applyStep(9_971, 30, { min: 9_970, max: 10_040 })).toBe(9_990);
    });

    test('keeps the price when no multiple of the step fits in the bounds', () => {
        expect(applyStep(10_010, 100, { min: 10_005, max: 10_020 })).toBe(10_010);
    });

    test('treats bounds that are themselves multiples of the step as reachable', () => {
        expect(applyStep(10_049, 100, { min: 9_900, max: 10_000 })).toBe(10_000);
    });
});

describe('step with min/max bounds', () => {
    test.each([1, 2, 3, 4, 5])(
        'keeps every price on the grid and inside the bounds (seed %i)',
        (seed) => {
            const { data } = getStockPrices({
                startPrice: 10_000,
                length: 300,
                volatility: 1,
                min: 9_960,
                max: 10_040,
                step: 30,
                algorithm: 'GBM',
                seed
            });

            for (const price of data.slice(1)) {
                expect(price).toBeGreaterThanOrEqual(9_960);
                expect(price).toBeLessThanOrEqual(10_040);
                expect(price % 30).toBe(0);
            }
        }
    );
});
