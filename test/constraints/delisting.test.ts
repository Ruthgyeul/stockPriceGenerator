import { describe, expect, test } from 'vitest';
import { applyDelisting } from '../../src/constraints/delisting';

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
