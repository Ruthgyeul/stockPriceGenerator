import { describe, expect, test } from 'vitest';
import { decimalsForDataType, roundToDecimals } from '../../src/format/decimals';

const roundToDataType = (price: number, dataType: 'float' | 'int') =>
    roundToDecimals(price, decimalsForDataType(dataType));
import { getContStockPrices, getStockPrices } from '../../src';

describe('rounding by data type', () => {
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

describe('decimals option', () => {
    const base = { startPrice: 100, length: 200, volatility: 0.5, seed: 9 };
    const places = (value: number) => (value.toString().split('.')[1] ?? '').length;

    test('rounds every price to the given number of decimals', () => {
        const { data } = getStockPrices({ ...base, startPrice: 1.234567, decimals: 4 });
        expect(data[0]).toBe(1.2346);
        expect(Math.max(...data.map(places))).toBeLessThanOrEqual(4);
        expect(data.some((price) => places(price) > 2)).toBe(true);
    });

    test('decimals: 0 matches dataType int', () => {
        expect(getStockPrices({ ...base, decimals: 0 }).data).toEqual(
            getStockPrices({ ...base, dataType: 'int' }).data
        );
    });

    test('decimals: 2 matches the default float output', () => {
        expect(getStockPrices({ ...base, decimals: 2 }).data).toEqual(getStockPrices(base).data);
    });

    test('rejects decimals that conflict with dataType int', () => {
        expect(() => getStockPrices({ ...base, dataType: 'int', decimals: 2 })).toThrow(
            expect.objectContaining({ option: 'decimals', code: 'CONFLICTING_OPTIONS' })
        );
    });

    test.each([-1, 1.5, 13])('rejects decimals = %s', (decimals) => {
        expect(() => getStockPrices({ ...base, decimals })).toThrow(
            expect.objectContaining({ option: 'decimals' })
        );
    });
});
