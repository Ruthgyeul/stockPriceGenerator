import { describe, expect, it } from 'vitest';
import { getStockPrices, StockPriceOptionsError } from '../../src';
import { deriveStepsPerYear } from '../../src/calendar/stepsPerYear';
import { parseSession, parseTime } from '../../src/calendar/session';

const iso = (timestamps: number[] | undefined) =>
    (timestamps ?? []).map((t) => new Date(t).toISOString());

const KRX_HOURS = { open: '09:00', close: '15:30' };

describe('tradingHours', () => {
    it('keeps intraday bars inside the session and resumes at the next open', () => {
        // Friday 2026-01-02 in Seoul, 14:00 local (05:00 UTC).
        const { timestamps } = getStockPrices({
            startPrice: 100,
            length: 4,
            startDate: '2026-01-02T05:00:00Z',
            timeframe: '1h',
            timeZone: 'Asia/Seoul',
            skipWeekends: true,
            tradingHours: KRX_HOURS
        });
        expect(iso(timestamps)).toEqual([
            '2026-01-02T05:00:00.000Z', // 14:00
            '2026-01-02T06:00:00.000Z', // 15:00, the last bar that starts before 15:30
            '2026-01-05T00:00:00.000Z', // Monday 09:00
            '2026-01-05T01:00:00.000Z'
        ]);
    });

    it('moves a start before the open to the open', () => {
        const { timestamps } = getStockPrices({
            startPrice: 100,
            length: 1,
            startDate: '2026-01-05T06:00:00Z',
            timeframe: '5m',
            tradingHours: { open: '09:30', close: '16:00' }
        });
        expect(iso(timestamps)).toEqual(['2026-01-05T09:30:00.000Z']);
    });

    it('places daily bars at the session open', () => {
        const { timestamps } = getStockPrices({
            startPrice: 100,
            length: 2,
            startDate: '2026-01-05',
            timeZone: 'America/New_York',
            tradingHours: { open: '09:30', close: '16:00' }
        });
        // 2026-01-05T00:00Z is still January 4 in New York.
        expect(iso(timestamps)).toEqual(['2026-01-04T14:30:00.000Z', '2026-01-05T14:30:00.000Z']);
    });

    it('accepts a session that runs to midnight', () => {
        const { timestamps } = getStockPrices({
            startPrice: 100,
            length: 2,
            startDate: '2026-01-05T23:30:00Z',
            timeframe: '30m',
            tradingHours: { open: '22:00', close: '24:00' }
        });
        expect(iso(timestamps)).toEqual(['2026-01-05T23:30:00.000Z', '2026-01-06T22:00:00.000Z']);
    });

    it('counts only session bars in the derived stepsPerYear', () => {
        const session = parseSession(KRX_HOURS);
        expect(deriveStepsPerYear({ timeframe: '1h', skipWeekends: false, session })).toBe(365 * 7);
        expect(deriveStepsPerYear({ timeframe: '1d', skipWeekends: false, session })).toBe(365);
    });

    it.each([
        [{ open: '9:00', close: '15:30' }],
        [{ open: '09:00', close: '25:00' }],
        [{ open: '09:60', close: '15:30' }],
        [{ open: '15:30', close: '09:00' }],
        [{ open: '24:00', close: '24:00' }],
        [{ open: '09:00' }],
        ['09:00-15:30']
    ])('rejects %o', (tradingHours) => {
        const call = () =>
            getStockPrices({
                startPrice: 100,
                tradingHours: tradingHours as unknown as typeof KRX_HOURS
            });
        expect(call).toThrow(StockPriceOptionsError);
        expect(call).toThrow(expect.objectContaining({ option: 'tradingHours' }) as Error);
    });
});

describe('parseTime', () => {
    it('reads HH:mm as milliseconds after midnight', () => {
        expect(parseTime('00:00')).toBe(0);
        expect(parseTime('15:30')).toBe((15 * 60 + 30) * 60_000);
        expect(parseTime('24:00')).toBe(24 * 3_600_000);
        expect(parseTime('24:30')).toBeUndefined();
    });
});
