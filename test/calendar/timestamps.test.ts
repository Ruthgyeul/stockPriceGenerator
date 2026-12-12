import { describe, expect, it } from 'vitest';
import { getStockPrices, StockPriceOptionsError } from '../../src';
import { deriveStepsPerYear } from '../../src/calendar/stepsPerYear';
import { TIMEFRAMES } from '../../src/calendar/timeframe';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

describe('startDate and timeframe', () => {
    it('omits timestamps when startDate is not set', () => {
        const result = getStockPrices({ startPrice: 100, length: 5, seed: 1 });
        expect(result.timestamps).toBeUndefined();
    });

    it('returns one daily timestamp per price by default', () => {
        const start = Date.UTC(2026, 0, 1);
        const { data, timestamps } = getStockPrices({
            startPrice: 100,
            length: 4,
            seed: 1,
            startDate: start
        });
        expect(timestamps).toEqual([start, start + DAY, start + 2 * DAY, start + 3 * DAY]);
        expect(timestamps).toHaveLength(data.length);
    });

    it.each([
        ['Date', new Date('2026-01-01T00:00:00Z')],
        ['ISO string', '2026-01-01T00:00:00Z'],
        ['epoch milliseconds', Date.UTC(2026, 0, 1)]
    ])('accepts startDate as a %s', (_, startDate) => {
        const { timestamps } = getStockPrices({ startPrice: 100, length: 1, startDate });
        expect(timestamps).toEqual([Date.UTC(2026, 0, 1)]);
    });

    it('spaces timestamps by the timeframe', () => {
        const start = Date.UTC(2026, 0, 1, 9);
        const { timestamps } = getStockPrices({
            startPrice: 100,
            length: 3,
            startDate: start,
            timeframe: '15m'
        });
        expect(timestamps).toEqual([start, start + 15 * 60_000, start + 30 * 60_000]);
    });

    it('keeps the prices of a daily series unchanged by startDate', () => {
        const base = { startPrice: 100, length: 50, seed: 3, volatility: 0.3 };
        const plain = getStockPrices(base);
        const dated = getStockPrices({ ...base, startDate: '2026-01-01', timeframe: '1d' });
        expect(dated.data).toEqual(plain.data);
    });

    it.each([
        [{ startDate: 'not a date' }, 'startDate'],
        [{ startDate: Number.NaN }, 'startDate'],
        [{ startDate: new Date(Number.NaN) }, 'startDate'],
        [{ startDate: {} }, 'startDate'],
        [{ timeframe: '2h' }, 'timeframe']
    ])('rejects %o', (extra, option) => {
        const call = () => getStockPrices({ startPrice: 100, ...(extra as object) });
        expect(call).toThrow(StockPriceOptionsError);
        expect(call).toThrow(expect.objectContaining({ option }) as Error);
    });
});

describe('deriveStepsPerYear', () => {
    it('gives 365 daily steps and 8760 hourly steps', () => {
        expect(deriveStepsPerYear({ timeframe: '1d', skipWeekends: false })).toBe(365);
        expect(deriveStepsPerYear({ timeframe: '1h', skipWeekends: false })).toBe(8760);
        expect(deriveStepsPerYear({ timeframe: '1w', skipWeekends: false })).toBeCloseTo(365 / 7);
    });

    it('scales per-step volatility with the timeframe', () => {
        // Hourly steps carry a 24th of the daily variance, so moves are about 1/sqrt(24) as large.
        const moves = (timeframe: keyof typeof TIMEFRAMES) => {
            const { data } = getStockPrices({
                startPrice: 100,
                length: 2000,
                seed: 9,
                algorithm: 'GBM',
                volatility: 0.5,
                decimals: 8,
                timeframe
            });
            const returns = data.slice(1).map((p, i) => Math.log(p / (data[i] ?? p)));
            return Math.sqrt(returns.reduce((sum, r) => sum + r * r, 0) / returns.length);
        };
        expect(moves('1d') / moves('1h')).toBeCloseTo(Math.sqrt(24), 0);
    });

    it('lets an explicit stepsPerYear win over the timeframe', () => {
        const base = { startPrice: 100, length: 30, seed: 4, algorithm: 'GBM' as const };
        const explicit = getStockPrices({ ...base, timeframe: '1h', stepsPerYear: 365 });
        const daily = getStockPrices(base);
        expect(explicit.data).toEqual(daily.data);
    });
});
