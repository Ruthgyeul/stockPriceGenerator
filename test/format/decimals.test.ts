import { describe, expect, test } from 'vitest';
import { roundToDataType } from '../../src/format/decimals';
import { getContStockPrices, getStockPrices } from '../../src';

describe('roundToDataType', () => {
    test('rounds to the nearest integer when dataType is "int"', () => {
        expect(roundToDataType(10.4, 'int')).toBe(10);
        expect(roundToDataType(10.5, 'int')).toBe(11);
        expect(Number.isInteger(roundToDataType(10.4, 'int'))).toBe(true);
    });

    test('rounds to 2 decimal places when dataType is "float"', () => {
        expect(roundToDataType(10.12345, 'float')).toBe(10.12);
        expect(roundToDataType(10, 'float')).toBe(10);
    });

    test('always returns a number', () => {
        expect(typeof roundToDataType(10.12345, 'float')).toBe('number');
        expect(typeof roundToDataType(10.6, 'int')).toBe('number');
    });
});

describe('start price formatting', () => {
    const base = { startPrice: 10_123.456, length: 3, seed: 3 };

    test('rounds the start price to cents for float output', () => {
        expect(getStockPrices(base).data[0]).toBe(10_123.46);
    });

    test('rounds the start price to an integer for int output', () => {
        expect(getStockPrices({ ...base, dataType: 'int' }).data[0]).toBe(10_123);
    });

    test('aligns the start price to the step', () => {
        expect(getStockPrices({ ...base, step: 500 }).data[0]).toBe(10_000);
    });

    test('uses the same formatted start price in the continuous generator', () => {
        const generator = getContStockPrices({ ...base, step: 500 });
        expect(generator.getCurrentPrice()).toBe(10_000);
    });
});
