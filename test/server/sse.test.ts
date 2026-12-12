import { describe, expect, it, vi } from 'vitest';
import { StockPriceOptionsError } from '../../src';
import { createSseResponse, formatSseEvent, SSE_HEADERS } from '../../src/server';
import { createPriceFeed } from '../../src/server/feed';

describe('formatSseEvent', () => {
    it('frames JSON data with an optional id', () => {
        expect(formatSseEvent('tick', { price: 1 })).toBe('event: tick\ndata: {"price":1}\n\n');
        expect(formatSseEvent('tick', 'a\nb', 7)).toBe('id: 7\nevent: tick\ndata: "a\\nb"\n\n');
        expect(formatSseEvent('tick', null, 'x\r\ny')).toBe('id: xy\nevent: tick\ndata: null\n\n');
    });

    it('rejects event names that would break the framing', () => {
        expect(() => formatSseEvent('tick\ndata: x', 1)).toThrow(TypeError);
    });
});

describe('createSseResponse', () => {
    it('streams ticks as server-sent events', async () => {
        const response = createSseResponse(
            { startPrice: 100, length: 2, interval: 1, seed: 1 },
            { headers: { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'text/plain' } }
        );
        expect(response.headers.get('content-type')).toBe(SSE_HEADERS['Content-Type']);
        expect(response.headers.get('access-control-allow-origin')).toBe('*');
        const text = await response.text();
        const events = text.split('\n\n').filter(Boolean);
        expect(events).toHaveLength(2);
        expect(events[0]).toMatch(/^id: 0\nevent: tick\ndata: \{"price":100,/);
        expect(events[1]).toMatch(/^id: 1\n/);
    });

    it('uses a custom event name', async () => {
        const text = await createSseResponse(
            { startPrice: 5, length: 1 },
            { event: 'price' }
        ).text();
        expect(text).toContain('event: price\n');
    });

    it('validates options on the call', () => {
        expect(() => createSseResponse({ startPrice: -1 })).toThrow(StockPriceOptionsError);
    });
});

describe('createPriceFeed', () => {
    it('reports listener errors without stopping other listeners', () => {
        vi.useFakeTimers();
        try {
            const onError = vi.fn();
            const feed = createPriceFeed({
                symbol: 'A',
                options: { startPrice: 10, interval: 100 },
                historyLength: 10,
                onError
            });
            const received = vi.fn();
            feed.subscribe(() => {
                throw new Error('listener failed');
            });
            const unsubscribe = feed.subscribe(received);
            feed.start();
            feed.start();
            vi.advanceTimersByTime(100);
            expect(onError).toHaveBeenCalledWith(new Error('listener failed'));
            expect(received).toHaveBeenCalledTimes(1);
            unsubscribe();
            vi.advanceTimersByTime(100);
            expect(received).toHaveBeenCalledTimes(1);
            expect(feed.history()).toHaveLength(3);
            feed.stop();
        } finally {
            vi.useRealTimers();
        }
    });

    it('restarts its schedule after a stall instead of bursting', () => {
        vi.useFakeTimers();
        try {
            const feed = createPriceFeed({
                symbol: 'A',
                options: { startPrice: 10, interval: 100 },
                historyLength: 100,
                onError: vi.fn()
            });
            const block = (ms: number) => {
                const until = Date.now() + ms;
                vi.setSystemTime(until);
            };
            feed.subscribe((tick) => {
                if (tick.tick === 1) block(350);
            });
            feed.start();
            vi.advanceTimersByTime(100);
            expect(feed.latest().tick).toBe(1);
            vi.advanceTimersByTime(99);
            expect(feed.latest().tick).toBe(1);
            vi.advanceTimersByTime(1);
            expect(feed.latest().tick).toBe(2);
            feed.stop();
        } finally {
            vi.useRealTimers();
        }
    });
});
