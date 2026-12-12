import { describe, expect, it } from 'vitest';
import { getCandles, getStockPrices, StockPriceOptionsError } from '../../src';
import type { PriceEvent } from '../../src';

const base = { startPrice: 100, length: 30, seed: 3, decimals: 6 };

describe('shock events', () => {
    it('moves the price by the change at the given index', () => {
        const plain = getStockPrices(base).data;
        const shocked = getStockPrices({
            ...base,
            events: [{ type: 'shock', at: 10, change: -0.2 }]
        }).data;
        expect(shocked.slice(0, 10)).toEqual(plain.slice(0, 10));
        // The model step at index 10 is the same; the shock scales it by 0.8.
        const plainMove = (plain[10] ?? 0) / (plain[9] ?? 1);
        expect((shocked[10] ?? 0) / (shocked[9] ?? 1)).toBeCloseTo(plainMove * 0.8, 5);
    });

    it('fires a dated shock at the first period on or after the date', () => {
        const { data } = getStockPrices({
            ...base,
            volatility: 0,
            drift: 0,
            startDate: '2026-01-02',
            skipWeekends: true,
            events: [{ type: 'shock', date: '2026-01-03', change: 1 }]
        });
        // 2026-01-03 is a Saturday, so the shock lands on Monday, index 1.
        expect(data.slice(0, 3)).toEqual([100, 200, 200]);
    });

    it('combines shocks in the same period', () => {
        const { data } = getStockPrices({
            ...base,
            volatility: 0,
            drift: 0,
            events: [
                { type: 'shock', at: 2, change: 0.5 },
                { type: 'shock', at: 2, change: -0.5 }
            ]
        });
        expect(data[2]).toBe(75);
    });

    it('lets price limits clamp a shock', () => {
        const { data } = getStockPrices({
            ...base,
            volatility: 0,
            drift: 0,
            dailyPriceLimit: 0.3,
            events: [{ type: 'shock', at: 1, change: -0.5 }]
        });
        expect(data[1]).toBe(70);
    });
});

describe('halt events', () => {
    it('keeps the price unchanged for the duration', () => {
        const { data } = getStockPrices({
            ...base,
            events: [{ type: 'halt', at: 5, duration: 3 }]
        });
        expect(data[5]).toBe(data[4]);
        expect(data[6]).toBe(data[4]);
        expect(data[7]).toBe(data[4]);
        expect(data[8]).not.toBe(data[7]);
    });

    it('freezes whole candles and stops their volume', () => {
        const { candles } = getCandles({
            ...base,
            length: 6,
            events: [{ type: 'halt', at: 2, duration: 2 }]
        });
        for (const candle of candles.slice(2, 4)) {
            expect(candle.high).toBe(candle.open);
            expect(candle.low).toBe(candle.open);
            expect(candle.close).toBe(candle.open);
            expect(candle.volume).toBe(0);
        }
        expect(candles[4]?.volume).toBeGreaterThan(0);
    });
});

describe('event validation', () => {
    it.each<[unknown, string]>([
        [{ type: 'shock', change: 0.1 }, 'exactly one of at and date'],
        [{ type: 'shock', at: 1, date: '2026-01-01', change: 0.1 }, 'exactly one of at and date'],
        [{ type: 'shock', at: -1, change: 0.1 }, 'at must be'],
        [{ type: 'shock', at: 1.5, change: 0.1 }, 'at must be'],
        [{ type: 'shock', at: 1, change: -1 }, 'change must be'],
        [{ type: 'halt', at: 1, duration: 0 }, 'duration must be'],
        [{ type: 'split', at: 1 }, 'type must be'],
        [{ type: 'shock', date: 'soon', change: 0.1 }, 'date must be'],
        [null, 'must be an object']
    ])('rejects %o', (event, message) => {
        const call = () =>
            getStockPrices({ ...base, startDate: '2026-01-01', events: [event as PriceEvent] });
        expect(call).toThrow(StockPriceOptionsError);
        expect(call).toThrow(message);
    });

    it('needs startDate for dated events', () => {
        expect(() =>
            getStockPrices({ ...base, events: [{ type: 'halt', date: '2026-01-05', duration: 1 }] })
        ).toThrow(expect.objectContaining({ code: 'CONFLICTING_OPTIONS' }) as Error);
    });

    it('rejects a non-array', () => {
        expect(() => getStockPrices({ ...base, events: {} as unknown as PriceEvent[] })).toThrow(
            StockPriceOptionsError
        );
    });
});
