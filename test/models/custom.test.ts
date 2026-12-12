import { describe, expect, it } from 'vitest';
import { getStockPrices, StockPriceOptionsError } from '../../src';
import type { CustomModel } from '../../src';

const trendWithNoise: CustomModel = (price, { dt, drift, volatility, shock }) =>
    price * Math.exp((drift - 0.5 * volatility ** 2) * dt + volatility * Math.sqrt(dt) * shock());

describe('custom model functions', () => {
    it('repeats the same series for the same seed', () => {
        const options = {
            startPrice: 1000,
            length: 50,
            decimals: 4,
            algorithm: trendWithNoise,
            seed: 7
        };
        expect(getStockPrices(options).data).toEqual(getStockPrices(options).data);
        expect(getStockPrices({ ...options, seed: 8 }).data).not.toEqual(
            getStockPrices(options).data
        );
    });

    it('passes the options and step length in the context', () => {
        const seen: { dt: number; drift: number; volatility: number }[] = [];
        getStockPrices({
            startPrice: 100,
            length: 3,
            drift: 0.1,
            volatility: 0.2,
            stepsPerYear: 250,
            algorithm: (price, { dt, drift, volatility }) => {
                seen.push({ dt, drift, volatility });
                return price;
            }
        });
        expect(seen).toHaveLength(2);
        expect(seen[0]).toEqual({ dt: 1 / 250, drift: 0.1, volatility: 0.2 });
    });

    it('keeps state between steps of one series and resets it for the next', () => {
        const counter: CustomModel = (price, { state }) => {
            state.calls = (state.calls ?? 0) + 1;
            return price + state.calls;
        };
        const options = { startPrice: 100, length: 4, algorithm: counter };
        expect(getStockPrices(options).data).toEqual([100, 101, 103, 106]);
        expect(getStockPrices(options).data).toEqual([100, 101, 103, 106]);
    });

    it('draws uniform numbers from the seeded source', () => {
        const uniform: CustomModel = (price, { random }) => {
            const value = random();
            expect(value).toBeGreaterThanOrEqual(0);
            expect(value).toBeLessThan(1);
            return price * (1 + (value - 0.5) / 100);
        };
        const options = { startPrice: 100, length: 20, decimals: 6, algorithm: uniform, seed: 3 };
        expect(getStockPrices(options).data).toEqual(getStockPrices(options).data);
    });

    it('uses Student-t shocks when innovations is studentT', () => {
        const shocks: number[] = [];
        const record: CustomModel = (price, { shock }) => {
            shocks.push(shock());
            return price;
        };
        getStockPrices({ startPrice: 100, length: 2, seed: 1, algorithm: record });
        getStockPrices({
            startPrice: 100,
            length: 2,
            seed: 1,
            algorithm: record,
            innovations: 'studentT'
        });
        expect(shocks).toHaveLength(2);
        expect(shocks[0]).not.toBe(shocks[1]);
    });

    it('still applies bounds and formatting to the returned price', () => {
        const runaway: CustomModel = (price) => price * 2;
        const { data } = getStockPrices({
            startPrice: 100,
            length: 5,
            max: 300,
            algorithm: runaway
        });
        expect(Math.max(...data)).toBeLessThanOrEqual(300);
    });

    it.each([Number.NaN, Number.POSITIVE_INFINITY, -1, '5'])(
        'rejects a model that returns %s',
        (returned) => {
            const broken = (() => returned) as unknown as CustomModel;
            expect(() => getStockPrices({ startPrice: 100, length: 3, algorithm: broken })).toThrow(
                StockPriceOptionsError
            );
        }
    );

    it('still rejects unknown algorithm names', () => {
        expect(() =>
            getStockPrices({ startPrice: 100, length: 3, algorithm: 'Heston' as 'GBM' })
        ).toThrow(/custom model function/);
    });
});
