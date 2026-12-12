import { describe, expect, test } from 'vitest';
import { applyDelisting } from '../../src/constraints/delisting';
import { getStockPrices } from '../../src';

const DEFAULT_THRESHOLD = 0.01;

describe('applyDelisting', () => {
    test('leaves a healthy price untouched', () => {
        expect(applyDelisting(100, DEFAULT_THRESHOLD)).toBe(100);
        expect(applyDelisting(0.5, DEFAULT_THRESHOLD)).toBe(0.5);
    });

    test('zeroes out a price at or below the default near-zero threshold (0.01)', () => {
        expect(applyDelisting(0.01, DEFAULT_THRESHOLD)).toBe(0);
        expect(applyDelisting(0.001, DEFAULT_THRESHOLD)).toBe(0);
        expect(applyDelisting(0, DEFAULT_THRESHOLD)).toBe(0);
    });

    test('zeroes out a negative price', () => {
        expect(applyDelisting(-5, DEFAULT_THRESHOLD)).toBe(0);
    });

    test('leaves a price just above the default threshold untouched', () => {
        expect(applyDelisting(0.011, DEFAULT_THRESHOLD)).toBe(0.011);
    });

    test('honors a custom threshold', () => {
        expect(applyDelisting(5, 10)).toBe(0);
        expect(applyDelisting(15, 10)).toBe(15);
    });
});

describe('delistingThreshold option', () => {
    const falling = {
        startPrice: 100,
        length: 365,
        algorithm: 'GBM',
        drift: -20,
        volatility: 2,
        delisting: true,
        seed: 1
    } as const;

    test('delists earlier with a higher threshold', () => {
        const defaultIndex = getStockPrices(falling).data.indexOf(0);
        const earlyIndex = getStockPrices({ ...falling, delistingThreshold: 5 }).data.indexOf(0);
        expect(earlyIndex).toBeGreaterThan(0);
        expect(earlyIndex).toBeLessThan(defaultIndex);
    });

    test('zeroes the first price at or below the threshold and keeps it at 0', () => {
        const { data } = getStockPrices({ ...falling, delistingThreshold: 5 });
        const index = data.indexOf(0);
        expect(data[index - 1]).toBeGreaterThan(5);
        expect(data.slice(index).every((price) => price === 0)).toBe(true);
    });

    test('rejects a negative threshold', () => {
        expect(() => getStockPrices({ ...falling, delistingThreshold: -1 })).toThrow(
            expect.objectContaining({ option: 'delistingThreshold', code: 'OUT_OF_RANGE' })
        );
    });
});
