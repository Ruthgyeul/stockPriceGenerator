import { afterEach, describe, expect, it, vi } from 'vitest';
import { createPriceStream, getStockPrices, StockPriceOptionsError } from '../../src';
import type { PriceTick } from '../../src';

describe('createPriceStream', () => {
    afterEach(() => {
        vi.useRealTimers();
    });

    it('streams the same prices as getStockPrices and then closes', async () => {
        const options = { startPrice: 100, length: 10, seed: 3, interval: 1 };
        const prices: number[] = [];
        for await (const tick of createPriceStream(options)) prices.push(tick.price);
        expect(prices).toEqual(getStockPrices(options).data);
    });

    it('produces ticks only when read', async () => {
        vi.useFakeTimers({ now: 0 });
        const reader = createPriceStream({ startPrice: 100, interval: 1000 }).getReader();
        await vi.advanceTimersByTimeAsync(5000);

        // Nothing was read ahead while idle, so the first read is the start price.
        expect((await reader.read()).value?.tick).toBe(0);
        const pending = reader.read();
        await vi.advanceTimersByTimeAsync(1000);
        expect((await pending).value?.tick).toBe(1);
        await reader.cancel();
    });

    it('stops its timer when cancelled', async () => {
        vi.useFakeTimers({ now: 0 });
        const reader = createPriceStream({ startPrice: 100, interval: 1000 }).getReader();
        await reader.read();
        await reader.cancel();
        expect(vi.getTimerCount()).toBe(0);
    });

    it('pipes through transform streams', async () => {
        const prices = createPriceStream({ startPrice: 100, length: 3, interval: 1 }).pipeThrough(
            new TransformStream<PriceTick, number>({
                transform: (tick, controller) => controller.enqueue(tick.price)
            })
        );
        const received: number[] = [];
        for await (const price of prices) received.push(price);
        expect(received).toHaveLength(3);
    });

    it('validates options on the call', () => {
        expect(() => createPriceStream({ startPrice: Number.NaN })).toThrow(StockPriceOptionsError);
    });
});
