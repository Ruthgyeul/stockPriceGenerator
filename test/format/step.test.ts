import { describe, expect, test } from 'vitest';
import { applyStep, decimalPlaces } from '../../src/format/step';
import { getStockPrices } from '../../src';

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

describe('fractional steps', () => {
    test('counts decimal places, including exponent notation', () => {
        expect(decimalPlaces(500)).toBe(0);
        expect(decimalPlaces(0.05)).toBe(2);
        expect(decimalPlaces(0.25)).toBe(2);
        expect(decimalPlaces(1e-7)).toBe(7);
        expect(decimalPlaces(2.5e-3)).toBe(4);
    });

    test('returns exact multiples without floating-point noise', () => {
        expect(applyStep(100.79, 0.1)).toBe(100.8);
        expect(applyStep(0.3, 0.1)).toBe(0.3);
        expect(applyStep(1.2345, 0.0005)).toBe(1.2345);
        expect(applyStep(100.29, 0.1, { min: 100, max: 100.3 })).toBe(100.3);
    });

    test('keeps every generated price at the precision of the step', () => {
        const { data } = getStockPrices({ startPrice: 100, length: 500, step: 0.1, seed: 3 });
        for (const price of data) {
            expect(decimalPlaces(price)).toBeLessThanOrEqual(1);
        }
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
