import { describe, expect, it } from 'vitest';
import { getStockPrices, StockPriceOptionsError } from '../../src';
import { deriveStepsPerYear } from '../../src/calendar/stepsPerYear';

const iso = (timestamps: number[] | undefined) =>
    (timestamps ?? []).map((t) => new Date(t).toISOString());

describe('skipWeekends and holidays', () => {
    it('skips Saturdays and Sundays on a daily timeframe', () => {
        // 2026-01-02 is a Friday.
        const { timestamps } = getStockPrices({
            startPrice: 100,
            length: 3,
            startDate: '2026-01-02T00:00:00Z',
            skipWeekends: true
        });
        expect(iso(timestamps)).toEqual([
            '2026-01-02T00:00:00.000Z',
            '2026-01-05T00:00:00.000Z',
            '2026-01-06T00:00:00.000Z'
        ]);
    });

    it('moves a weekend start to the next trading day', () => {
        const { timestamps } = getStockPrices({
            startPrice: 100,
            length: 1,
            startDate: '2026-01-03T10:00:00Z',
            skipWeekends: true
        });
        expect(iso(timestamps)).toEqual(['2026-01-05T10:00:00.000Z']);
    });

    it('skips holidays given as strings, Dates, and epoch milliseconds', () => {
        const { timestamps } = getStockPrices({
            startPrice: 100,
            length: 3,
            startDate: '2026-01-01T00:00:00Z',
            holidays: ['2026-01-01', new Date('2026-01-02T12:00:00Z'), Date.UTC(2026, 0, 4)]
        });
        expect(iso(timestamps)).toEqual([
            '2026-01-03T00:00:00.000Z',
            '2026-01-05T00:00:00.000Z',
            '2026-01-06T00:00:00.000Z'
        ]);
    });

    it('jumps intraday steps over closed days to the next midnight', () => {
        const { timestamps } = getStockPrices({
            startPrice: 100,
            length: 3,
            startDate: '2026-01-02T22:00:00Z',
            timeframe: '1h',
            skipWeekends: true
        });
        expect(iso(timestamps)).toEqual([
            '2026-01-02T22:00:00.000Z',
            '2026-01-02T23:00:00.000Z',
            '2026-01-05T00:00:00.000Z'
        ]);
    });

    it('keeps weekly bars on the same weekday after a holiday', () => {
        const { timestamps } = getStockPrices({
            startPrice: 100,
            length: 3,
            startDate: '2026-01-05T00:00:00Z',
            timeframe: '1w',
            holidays: ['2026-01-12']
        });
        expect(iso(timestamps)).toEqual([
            '2026-01-05T00:00:00.000Z',
            '2026-01-12T00:00:00.000Z',
            '2026-01-19T00:00:00.000Z'
        ]);
    });

    it('counts only weekdays in the derived stepsPerYear', () => {
        expect(deriveStepsPerYear({ timeframe: '1d', skipWeekends: true })).toBeCloseTo(
            (365 * 5) / 7
        );
        expect(deriveStepsPerYear({ timeframe: '1h', skipWeekends: true })).toBeCloseTo(
            ((365 * 5) / 7) * 24
        );
        expect(deriveStepsPerYear({ timeframe: '1w', skipWeekends: true })).toBeCloseTo(365 / 7);
    });
});

describe('timeZone', () => {
    it('reads weekends in the configured time zone', () => {
        // Friday 20:00 UTC is already Saturday 05:00 in Seoul.
        const { timestamps } = getStockPrices({
            startPrice: 100,
            length: 2,
            startDate: '2026-01-02T20:00:00Z',
            skipWeekends: true,
            timeZone: 'Asia/Seoul'
        });
        expect(iso(timestamps)).toEqual(['2026-01-04T20:00:00.000Z', '2026-01-05T20:00:00.000Z']);
    });

    it('keeps the wall-clock time of daily steps across a DST change', () => {
        // US daylight saving time starts on 2026-03-08.
        const { timestamps } = getStockPrices({
            startPrice: 100,
            length: 3,
            startDate: '2026-03-07T14:30:00Z',
            timeZone: 'America/New_York'
        });
        expect(iso(timestamps)).toEqual([
            '2026-03-07T14:30:00.000Z',
            '2026-03-08T13:30:00.000Z',
            '2026-03-09T13:30:00.000Z'
        ]);
    });

    it('reads holiday dates in the configured time zone', () => {
        const { timestamps } = getStockPrices({
            startPrice: 100,
            length: 2,
            startDate: '2026-01-01T00:00:00Z',
            timeZone: 'Asia/Seoul',
            holidays: [Date.UTC(2026, 0, 1, 20)]
        });
        // 2026-01-01T20:00Z is 2026-01-02 in Seoul, so the series moves from 09:00 on
        // January 1 to 09:00 on January 3, Seoul time.
        expect(iso(timestamps)).toEqual(['2026-01-01T00:00:00.000Z', '2026-01-03T00:00:00.000Z']);
    });
});

describe('calendar option validation', () => {
    it.each([
        [{ skipWeekends: 'yes' }, 'skipWeekends'],
        [{ timeZone: 'Mars/Olympus' }, 'timeZone'],
        [{ timeZone: 9 }, 'timeZone'],
        [{ holidays: '2026-01-01' }, 'holidays'],
        [{ holidays: ['2026-02-30'] }, 'holidays'],
        [{ holidays: ['01/01/2026'] }, 'holidays'],
        [{ holidays: [Number.NaN] }, 'holidays']
    ])('rejects %o', (extra, option) => {
        const call = () => getStockPrices({ startPrice: 100, ...(extra as object) });
        expect(call).toThrow(StockPriceOptionsError);
        expect(call).toThrow(expect.objectContaining({ option }) as Error);
    });
});
