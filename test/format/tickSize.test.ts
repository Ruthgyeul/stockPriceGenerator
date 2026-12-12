import { describe, expect, it } from 'vitest';
import { getStockPrices, StockPriceOptionsError } from '../../src';
import { applyTickSize, tickFromTable, toTickSizeFunction } from '../../src/format/tickSize';
import { KRX_TICK_SIZES } from '../../src/format/presets/krx';

const krxTick = tickFromTable(KRX_TICK_SIZES);

const isOnKrxGrid = (price: number) => price % krxTick(price) === 0;

describe('KRX tick sizes', () => {
    it.each([
        [1_999, 1],
        [2_000, 5],
        [4_995, 5],
        [5_000, 10],
        [19_990, 10],
        [20_000, 50],
        [49_950, 50],
        [50_000, 100],
        [199_900, 100],
        [200_000, 500],
        [499_500, 500],
        [500_000, 1_000],
        [3_000_000, 1_000]
    ])('uses a tick of %i at %i', (price, tick) => {
        expect(krxTick(price)).toBe(tick);
    });

    it('rounds prices to the tick of their tier', () => {
        expect(applyTickSize(1_234.4, krxTick)).toBe(1_234);
        expect(applyTickSize(3_337, krxTick)).toBe(3_335);
        expect(applyTickSize(72_349, krxTick)).toBe(72_300);
        expect(applyTickSize(72_351, krxTick)).toBe(72_400);
    });

    it('keeps every price of a series on the KRX grid', () => {
        const { data } = getStockPrices({
            startPrice: 71_234,
            length: 500,
            seed: 11,
            volatility: 0.6,
            tickSize: 'KRX'
        });
        expect(data.every(isOnKrxGrid)).toBe(true);
        expect(data[0]).toBe(71_200);
    });

    it('keeps ticked prices inside min and max', () => {
        const { data } = getStockPrices({
            startPrice: 10_000,
            length: 300,
            seed: 5,
            volatility: 2,
            min: 9_995,
            max: 10_105,
            tickSize: 'KRX'
        });
        expect(Math.min(...data)).toBeGreaterThanOrEqual(9_995);
        expect(Math.max(...data)).toBeLessThanOrEqual(10_105);
        expect(data.every(isOnKrxGrid)).toBe(true);
    });
});

describe('tickSize option', () => {
    it('treats a number like a fixed step', () => {
        const base = { startPrice: 100, length: 50, seed: 2 };
        expect(getStockPrices({ ...base, tickSize: 0.25 }).data).toEqual(
            getStockPrices({ ...base, step: 0.25 }).data
        );
    });

    it('accepts a function of the price', () => {
        const tickSize = (price: number) => (price < 100 ? 0.01 : 0.05);
        const { data } = getStockPrices({ startPrice: 100, length: 200, seed: 3, tickSize });
        for (const price of data) {
            const tick = tickSize(price);
            expect(Math.abs(price / tick - Math.round(price / tick))).toBeLessThan(1e-9);
        }
    });

    it('reports a function that returns an invalid tick', () => {
        expect(() => getStockPrices({ startPrice: 100, tickSize: () => 0 })).toThrow(
            expect.objectContaining({ code: 'INVALID_VALUE', option: 'tickSize' }) as Error
        );
    });

    it.each([0, -1, Number.NaN, 'NYSE', {}])('rejects tickSize %o', (tickSize) => {
        expect(() =>
            getStockPrices({ startPrice: 100, tickSize: tickSize as unknown as number })
        ).toThrow(StockPriceOptionsError);
    });

    it('rejects tickSize together with step', () => {
        expect(() => getStockPrices({ startPrice: 100, tickSize: 'KRX', step: 5 })).toThrow(
            expect.objectContaining({ code: 'CONFLICTING_OPTIONS' }) as Error
        );
    });

    it('converts every accepted form to a function', () => {
        expect(toTickSizeFunction(0.5)(123)).toBe(0.5);
        expect(toTickSizeFunction('KRX')(30_000)).toBe(50);
        expect(toTickSizeFunction(() => 7)(1)).toBe(7);
    });
});
