import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getContStockPrices, getStockPrices } from '../../src';
import type { PriceTick } from '../../src';

describe('onTick', () => {
    beforeEach(() => {
        vi.useFakeTimers({ now: Date.UTC(2026, 0, 5, 9) });
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    const collect = (options: Parameters<typeof getContStockPrices>[0], ticks: number) => {
        const received: PriceTick[] = [];
        const generator = getContStockPrices({ ...options, onTick: (t) => received.push(t) });
        generator.start();
        vi.advanceTimersByTime((options.interval ?? 0) * ticks);
        generator.stop();
        return received;
    };

    it('reports each price with its change and change percent', () => {
        const ticks = collect({ startPrice: 100, seed: 5, interval: 10, volatility: 0.5 }, 5);
        const { data } = getStockPrices({ startPrice: 100, seed: 5, volatility: 0.5, length: 6 });

        expect(ticks.map((t) => t.price)).toEqual(data.slice(1));
        ticks.forEach((t, i) => {
            expect(t.tick).toBe(i + 1);
            expect(t.previousPrice).toBe(data[i]);
            expect(t.change).toBeCloseTo(t.price - (data[i] ?? 0), 10);
            expect(t.changePercent).toBeCloseTo((t.change / (data[i] ?? 1)) * 100, 10);
        });
    });

    it('rounds the change to the output decimals', () => {
        const ticks = collect({ startPrice: 100.1, seed: 2, interval: 10 }, 20);
        for (const { change } of ticks) {
            expect(change).toBe(Number(change.toFixed(2)));
        }
    });

    it('stamps ticks with the wall clock without startDate', () => {
        const ticks = collect({ startPrice: 100, seed: 1, interval: 1000 }, 2);
        expect(ticks.map((t) => t.timestamp)).toEqual([
            Date.UTC(2026, 0, 5, 9, 0, 1),
            Date.UTC(2026, 0, 5, 9, 0, 2)
        ]);
    });

    it('stamps ticks with calendar time when startDate is set', () => {
        const ticks = collect(
            { startPrice: 100, seed: 1, interval: 10, startDate: '2026-01-02', skipWeekends: true },
            2
        );
        expect(ticks.map((t) => new Date(t.timestamp ?? 0).toISOString())).toEqual([
            '2026-01-05T00:00:00.000Z',
            '2026-01-06T00:00:00.000Z'
        ]);
    });

    it('reports a 0 percent change after the price reaches 0', () => {
        const ticks = collect(
            {
                startPrice: 1,
                seed: 3,
                interval: 10,
                delisting: true,
                delistingThreshold: 1,
                volatility: 1
            },
            3
        );
        const afterDelisting = ticks.filter((t) => t.previousPrice === 0);
        expect(afterDelisting.length).toBeGreaterThan(0);
        for (const t of afterDelisting) expect(t.changePercent).toBe(0);
    });

    it('runs after onPrice', () => {
        const calls: string[] = [];
        const generator = getContStockPrices({
            startPrice: 100,
            interval: 10,
            onPrice: () => calls.push('price'),
            onTick: () => calls.push('tick')
        });
        generator.start();
        vi.advanceTimersByTime(10);
        generator.stop();
        expect(calls).toEqual(['price', 'tick']);
    });

    it('rejects a non-function onTick', () => {
        expect(() =>
            getContStockPrices({ startPrice: 100, onTick: 1 as unknown as () => void })
        ).toThrow(expect.objectContaining({ option: 'onTick' }) as Error);
    });
});
