import { describe, expect, it } from 'vitest';
import { getStockPrices, StockPriceOptionsError } from '../../src';
import { gammaSample, studentTShock } from '../../src/random/innovations';
import { createTestRandom } from '../statistics/helpers';

const SAMPLES = 100_000;

function moments(values: number[]) {
    const mean = values.reduce((s, v) => s + v, 0) / values.length;
    const variance = values.reduce((s, v) => s + (v - mean) ** 2, 0) / values.length;
    const fourth = values.reduce((s, v) => s + (v - mean) ** 4, 0) / values.length;
    return { mean, variance, kurtosis: fourth / variance ** 2 };
}

describe('gammaSample', () => {
    it.each([0.5, 2.5, 10])('has mean and variance equal to the shape %d', (shape) => {
        const random = createTestRandom(3);
        const samples = Array.from({ length: SAMPLES }, () => gammaSample(shape, random));
        const { mean, variance } = moments(samples);
        // Standard errors at 100k samples are well under 2% of these values.
        expect(mean / shape).toBeCloseTo(1, 1);
        expect(variance / shape).toBeCloseTo(1, 1);
    });
});

describe('studentTShock', () => {
    it('has unit variance and fat tails', () => {
        const random = createTestRandom(5);
        const shape = createTestRandom(6);
        const samples = Array.from({ length: SAMPLES }, () => studentTShock(6, random, shape));
        const { mean, variance, kurtosis } = moments(samples);
        expect(mean).toBeCloseTo(0, 1);
        expect(variance).toBeCloseTo(1, 1);
        // A t distribution with 6 degrees of freedom has kurtosis 3 + 6 / (6 - 4) = 6;
        // sample kurtosis converges slowly, so only require clearly fatter than normal.
        expect(kurtosis).toBeGreaterThan(4.5);
    });
});

describe('innovations option', () => {
    const base = { startPrice: 100, length: 20_000, seed: 21, algorithm: 'GBM' as const };
    const returnMoments = (extra: object) => {
        const { data } = getStockPrices({ ...base, decimals: 10, volatility: 0.3, ...extra });
        return moments(data.slice(1).map((p, i) => Math.log(p / (data[i] ?? p))));
    };

    it('keeps the volatility and fattens the tails of returns', () => {
        const normal = returnMoments({});
        const studentT = returnMoments({ innovations: 'studentT', degreesOfFreedom: 5 });
        expect(studentT.variance / normal.variance).toBeCloseTo(1, 0);
        expect(normal.kurtosis).toBeLessThan(3.3);
        expect(studentT.kurtosis).toBeGreaterThan(5);
    });

    it('is reproducible for a seed', () => {
        const options = { ...base, length: 200, innovations: 'studentT' as const };
        expect(getStockPrices(options).data).toEqual(getStockPrices(options).data);
    });

    it('leaves output unchanged when set to normal', () => {
        expect(getStockPrices({ ...base, length: 200, innovations: 'normal' }).data).toEqual(
            getStockPrices({ ...base, length: 200 }).data
        );
    });

    it.each([
        [{ innovations: 'cauchy' }, 'innovations'],
        [{ degreesOfFreedom: 2 }, 'degreesOfFreedom'],
        [{ innovations: 'studentT', algorithm: 'RandomWalk' }, 'innovations'],
        [{ innovations: 'studentT', algorithm: undefined }, 'innovations']
    ])('rejects %o', (extra, option) => {
        const call = () => getStockPrices({ ...base, ...(extra as object) });
        expect(call).toThrow(StockPriceOptionsError);
        expect(call).toThrow(expect.objectContaining({ option }) as Error);
    });
});
