import { describe, expect, test } from 'vitest';
import { getContStockPrices, getStockPrices } from '../../src';
import type { StockPriceOptions } from '../../src';

// Options as a JavaScript caller might pass them, bypassing the TypeScript types.
const withOptions = (options: Record<string, unknown>) => () =>
    getStockPrices({ startPrice: 100, length: 5, ...options } as StockPriceOptions);

describe('numeric option validation', () => {
    test.each([
        ['startPrice', Number.NaN, 'INVALID_NUMBER'],
        ['startPrice', Infinity, 'INVALID_NUMBER'],
        ['startPrice', '100', 'INVALID_NUMBER'],
        ['length', 2.5, 'NOT_AN_INTEGER'],
        ['length', Number.NaN, 'INVALID_NUMBER'],
        ['volatility', Number.NaN, 'INVALID_NUMBER'],
        ['drift', Infinity, 'INVALID_NUMBER'],
        ['seed', 1.5, 'NOT_AN_INTEGER'],
        ['seed', 2 ** 60, 'OUT_OF_RANGE'],
        ['min', -1, 'OUT_OF_RANGE'],
        ['max', Number.NaN, 'INVALID_NUMBER'],
        ['step', -5, 'OUT_OF_RANGE'],
        ['longTermMean', 0, 'OUT_OF_RANGE'],
        ['reversionSpeed', -0.1, 'OUT_OF_RANGE'],
        ['jumpIntensity', -1, 'OUT_OF_RANGE'],
        ['jumpMean', Number.NaN, 'INVALID_NUMBER'],
        ['jumpVolatility', -0.2, 'OUT_OF_RANGE']
    ])('rejects %s = %s with %s', (option, value, code) => {
        expect(withOptions({ [option]: value })).toThrow(expect.objectContaining({ option, code }));
    });

    test('requires startPrice', () => {
        expect(() => getStockPrices({} as StockPriceOptions)).toThrow(
            expect.objectContaining({ option: 'startPrice', code: 'INVALID_NUMBER' })
        );
    });

    test('keeps step: 0 as "no step"', () => {
        expect(withOptions({ step: 0 })).not.toThrow();
    });

    test('accepts negative drift and negative jumpMean', () => {
        expect(withOptions({ drift: -0.5, jumpMean: -0.1 })).not.toThrow();
    });
});

describe('enum and type validation', () => {
    test('rejects an unknown algorithm and lists the valid ones', () => {
        expect(withOptions({ algorithm: 'gbm' })).toThrow(
            "algorithm must be one of 'RandomWalk', 'GBM', 'OU', 'JumpDiffusion', 'GARCH'"
        );
    });

    test('rejects an unknown dataType', () => {
        expect(withOptions({ dataType: 'integer' })).toThrow(
            expect.objectContaining({ option: 'dataType', code: 'INVALID_VALUE' })
        );
    });

    test('rejects a non-boolean delisting flag', () => {
        expect(withOptions({ delisting: 'yes' })).toThrow('delisting must be a boolean');
    });

    test('rejects callbacks that are not functions', () => {
        expect(() =>
            getContStockPrices({ startPrice: 100, onPrice: 'log' } as unknown as StockPriceOptions)
        ).toThrow(expect.objectContaining({ option: 'onPrice', code: 'INVALID_VALUE' }));
    });
});

describe('limits', () => {
    test('caps length at ten million', () => {
        expect(withOptions({ length: 10_000_000 + 1 })).toThrow(
            'length must be a positive integer no greater than 10,000,000'
        );
    });

    test.each([-10, Number.NaN, 2 ** 31])('rejects interval = %s', (interval) => {
        expect(() => getContStockPrices({ startPrice: 100, interval })).toThrow(
            expect.objectContaining({ option: 'interval' })
        );
    });

    test('keeps interval: 0 as "use the default interval"', () => {
        expect(() => getContStockPrices({ startPrice: 100, interval: 0 })).not.toThrow();
    });

    test('accepts a jump intensity above one jump per step', () => {
        expect(withOptions({ jumpIntensity: 500 })).not.toThrow();
    });
});
