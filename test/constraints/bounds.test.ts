import { describe, expect, test } from 'vitest';
import { applyBounds } from '../../src/constraints/bounds';
import { mathRandom } from '../../src/random/rng';

describe('applyBounds', () => {
    test('returns the price unchanged when min and max are both 0 (unbounded)', () => {
        expect(applyBounds(999999, 0, 0, mathRandom)).toBe(999999);
        expect(applyBounds(-999999, 0, 0, mathRandom)).toBe(-999999);
    });

    test('returns the price unchanged when it already sits within [min, max]', () => {
        expect(applyBounds(10000, 9000, 11000, mathRandom)).toBe(10000);
    });

    test('pulls a below-min price back up into [min, max]', () => {
        for (let i = 0; i < 50; i++) {
            const result = applyBounds(8000, 9000, 11000, mathRandom);
            expect(result).toBeGreaterThanOrEqual(9000);
            expect(result).toBeLessThanOrEqual(11000);
        }
    });

    test('pulls an above-max price back down into [min, max]', () => {
        for (let i = 0; i < 50; i++) {
            const result = applyBounds(12000, 9000, 11000, mathRandom);
            expect(result).toBeGreaterThanOrEqual(9000);
            expect(result).toBeLessThanOrEqual(11000);
        }
    });

    test('never returns a value outside [min, max], even for extreme overshoots', () => {
        for (let i = 0; i < 50; i++) {
            expect(applyBounds(-1e9, 9000, 11000, mathRandom)).toBeGreaterThanOrEqual(9000);
            expect(applyBounds(1e9, 9000, 11000, mathRandom)).toBeLessThanOrEqual(11000);
        }
    });

    test('clamps to a single point when min equals max', () => {
        expect(applyBounds(8000, 10000, 10000, mathRandom)).toBe(10000);
        expect(applyBounds(12000, 10000, 10000, mathRandom)).toBe(10000);
    });

    test('respects an effectively min-only bound (large max, small price)', () => {
        const result = applyBounds(100, 9000, 1_000_000, mathRandom);
        expect(result).toBeGreaterThanOrEqual(9000);
        expect(result).toBeLessThanOrEqual(1_000_000);
    });

    test('takes the pullback fraction from the given random source', () => {
        // A fraction of 0.5 pulls back 5% of the 2000 range: 12000 - 100 = 11900, clamped to 11000.
        expect(applyBounds(12000, 9000, 11000, { next: () => 0.5 })).toBe(11000);
        // 8950 + 0.5 * 0.1 * 2000 = 9050
        expect(applyBounds(8950, 9000, 11000, { next: () => 0.5 })).toBe(9050);
    });
});
