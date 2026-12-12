import { afterEach, describe, expect, it, vi } from 'vitest';
import { getStockPrices, iteratePrices, streamPrices, StockPriceOptionsError } from '../../src';
import type { PriceTick } from '../../src';

describe('iteratePrices', () => {
    it('yields the same prices as getStockPrices, start price first', () => {
        const options = { startPrice: 100, length: 30, seed: 9, algorithm: 'OU' as const };
        const ticks = [...iteratePrices(options)];
        expect(ticks.map((t) => t.price)).toEqual(getStockPrices(options).data);
        expect(ticks[0]).toEqual({
            price: 100,
            previousPrice: undefined,
            change: 0,
            changePercent: 0,
            tick: 0
        });
    });

    it('runs until the caller stops when length is not set', () => {
        const ticks: PriceTick[] = [];
        for (const tick of iteratePrices({ startPrice: 100, seed: 1 })) {
            ticks.push(tick);
            if (tick.tick === 500) break;
        }
        expect(ticks).toHaveLength(501);
    });

    it('includes calendar timestamps when startDate is set', () => {
        const options = {
            startPrice: 100,
            length: 3,
            startDate: '2026-01-05',
            timeframe: '1h' as const
        };
        const ticks = [...iteratePrices(options)];
        expect(ticks.map((t) => t.timestamp)).toEqual(getStockPrices(options).timestamps);
    });

    it('validates options on the call', () => {
        expect(() => iteratePrices({ startPrice: -1 })).toThrow(StockPriceOptionsError);
    });
});

describe('streamPrices', () => {
    afterEach(() => {
        vi.useRealTimers();
    });

    it('yields the start price at once and then one tick per interval', async () => {
        vi.useFakeTimers({ now: 0 });
        const stream = streamPrices({ startPrice: 100, seed: 4, interval: 1000, length: 3 });

        const first = await stream.next();
        expect(first.value).toMatchObject({ price: 100, tick: 0, timestamp: 0 });

        const pending = stream.next();
        await vi.advanceTimersByTimeAsync(1000);
        expect((await pending).value).toMatchObject({ tick: 1, timestamp: 1000 });

        const third = stream.next();
        await vi.advanceTimersByTimeAsync(1000);
        expect((await third).value).toMatchObject({ tick: 2, timestamp: 2000 });
        expect((await stream.next()).done).toBe(true);
    });

    it('matches getStockPrices for a seed', async () => {
        const options = { startPrice: 100, length: 20, seed: 6, interval: 1 };
        const prices: number[] = [];
        for await (const tick of streamPrices(options)) prices.push(tick.price);
        expect(prices).toEqual(getStockPrices(options).data);
    });

    it('stops when the loop breaks', async () => {
        let count = 0;
        for await (const tick of streamPrices({ startPrice: 100, interval: 1 })) {
            count += 1;
            if (tick.tick === 4) break;
        }
        expect(count).toBe(5);
    });

    it('does not let a slow consumer accumulate drift', async () => {
        vi.useFakeTimers({ now: 0 });
        const stream = streamPrices({ startPrice: 100, interval: 100, length: 4 });
        await stream.next();
        // The consumer is busy for 250 ms, past the first two due times.
        vi.setSystemTime(250);
        const overdue = stream.next();
        await vi.advanceTimersByTimeAsync(0);
        expect((await overdue).value?.timestamp).toBe(250);
        const next = stream.next();
        await vi.advanceTimersByTimeAsync(100);
        expect((await next).value?.timestamp).toBe(350);
    });

    it('validates options on the call', () => {
        expect(() => streamPrices({ startPrice: 100, interval: -5 })).toThrow(
            StockPriceOptionsError
        );
    });
});
