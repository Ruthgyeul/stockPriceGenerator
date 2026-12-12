import { describe, expect, it } from 'vitest';
import { getCandles, StockPriceOptionsError } from '../../src';
import { generateVolume } from '../../src/candles/volume';
import { createTestRandom } from '../statistics/helpers';

const mean = (values: number[]) => values.reduce((s, v) => s + v, 0) / values.length;

function correlation(xs: number[], ys: number[]): number {
    const mx = mean(xs);
    const my = mean(ys);
    let sxy = 0;
    let sxx = 0;
    let syy = 0;
    xs.forEach((x, i) => {
        const y = ys[i] ?? 0;
        sxy += (x - mx) * (y - my);
        sxx += (x - mx) ** 2;
        syy += (y - my) ** 2;
    });
    return sxy / Math.sqrt(sxx * syy);
}

describe('candle volume', () => {
    const options = { startPrice: 100, length: 3000, seed: 31, algorithm: 'GBM' as const };

    it('averages close to baseVolume', () => {
        const { candles } = getCandles({ ...options, baseVolume: 50_000 });
        expect(mean(candles.map((c) => c.volume)) / 50_000).toBeCloseTo(1, 1);
    });

    it('trades more on larger moves', () => {
        const { candles } = getCandles(options);
        const moves = candles.map((c) => Math.abs(Math.log(c.close / c.open)));
        expect(
            correlation(
                moves,
                candles.map((c) => c.volume)
            )
        ).toBeGreaterThan(0.3);
    });

    it('produces whole, non-negative volumes', () => {
        const { candles } = getCandles({ ...options, length: 200 });
        for (const { volume } of candles) {
            expect(Number.isInteger(volume)).toBe(true);
            expect(volume).toBeGreaterThanOrEqual(0);
        }
    });

    it('does not change the prices of a seed', () => {
        const prices = (baseVolume: number, volumeVolatility: number) =>
            getCandles({ ...options, length: 50, baseVolume, volumeVolatility }).candles.map(
                ({ open, high, low, close }) => [open, high, low, close]
            );
        expect(prices(10, 0)).toEqual(prices(1_000_000, 2));
    });

    it('is reproducible for a seed', () => {
        const volumes = () => getCandles({ ...options, length: 20 }).candles.map((c) => c.volume);
        expect(volumes()).toEqual(volumes());
    });

    it.each([
        [{ baseVolume: -1 }, 'baseVolume'],
        [{ volumeVolatility: Number.NaN }, 'volumeVolatility']
    ])('rejects %o', (extra, option) => {
        expect(() => getCandles({ startPrice: 100, ...extra })).toThrow(StockPriceOptionsError);
        expect(() => getCandles({ startPrice: 100, ...extra })).toThrow(
            expect.objectContaining({ option }) as Error
        );
    });
});

describe('generateVolume', () => {
    const params = { baseVolume: 1000, volumeVolatility: 0 };

    it('returns the base volume for a typical-sized move without noise', () => {
        const random = createTestRandom(1);
        const typicalMove = Math.sqrt(2 / Math.PI);
        const volume = generateVolume(
            { open: 100, close: 100 * Math.exp(typicalMove * 0.01), expectedMove: 0.01 },
            params,
            random
        );
        expect(volume).toBe(1000);
    });

    it('trades nothing once the price is zero', () => {
        const random = createTestRandom(1);
        expect(generateVolume({ open: 0, close: 0, expectedMove: 0.01 }, params, random)).toBe(0);
        expect(generateVolume({ open: 5, close: 0, expectedMove: 0.01 }, params, random)).toBe(0);
    });
});
