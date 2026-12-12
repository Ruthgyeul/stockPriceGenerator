import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { getStockPrices, getContStockPrices, StockPriceOptions } from '../src';

describe('Continuous generator - determinism and validation', () => {
    const baseOptions: StockPriceOptions = {
        startPrice: 10000,
        volatility: 0.1,
        drift: 0.05,
        algorithm: 'RandomWalk',
        interval: 20,
        seed: 777
    };

    beforeEach(() => {
        vi.useFakeTimers();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    test('two independent continuous generators with the same seed produce the same price sequence', () => {
        const pricesA: number[] = [];
        const pricesB: number[] = [];

        const generatorA = getContStockPrices({
            ...baseOptions,
            onPrice: (p) => pricesA.push(p)
        });
        const generatorB = getContStockPrices({
            ...baseOptions,
            onPrice: (p) => pricesB.push(p)
        });

        generatorA.start();
        generatorB.start();
        vi.advanceTimersByTime(200);
        generatorA.stop();
        generatorB.stop();

        expect(pricesA).toHaveLength(10);
        expect(pricesA).toEqual(pricesB);
    });

    test('getStockPrices throws synchronously for negative volatility', () => {
        expect(() => getStockPrices({ startPrice: 10000, length: 5, volatility: -1 })).toThrow(
            'Volatility must be a non-negative number'
        );
    });

    test('getContStockPrices reports the error via onError instead of throwing', () => {
        const onError = vi.fn();
        const generator = getContStockPrices({
            ...baseOptions,
            volatility: -1,
            onError
        });

        generator.start();
        vi.advanceTimersByTime(100);
        generator.stop();

        expect(onError).toHaveBeenCalledWith(expect.any(Error));
    });

    test('pause() stops ticking and continue() resumes it', () => {
        const onPrice = vi.fn();
        const generator = getContStockPrices({ ...baseOptions, onPrice });

        generator.start();
        vi.advanceTimersByTime(100);
        generator.pause();
        const callsAfterPause = onPrice.mock.calls.length;
        expect(callsAfterPause).toBe(5);

        // No ticks should happen while paused.
        vi.advanceTimersByTime(100);
        expect(onPrice).toHaveBeenCalledTimes(callsAfterPause);

        generator.continue();
        vi.advanceTimersByTime(100);
        generator.stop();
        expect(onPrice.mock.calls.length).toBeGreaterThan(callsAfterPause);
    });

    test('continue() is a no-op while already running', () => {
        const generator = getContStockPrices(baseOptions);
        generator.start();
        expect(() => generator.continue()).not.toThrow();
        generator.stop();
    });

    test('does not schedule the next tick until a slow onPrice callback returns', () => {
        // Only timers are faked: the callback below blocks on the real clock.
        vi.useRealTimers();
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });

        const tickTimestamps: number[] = [];
        const slowTickInterval = 30;
        const onPriceDelay = 40; // longer than the interval, so overlap would show up as bunched-up timestamps

        const generator = getContStockPrices({
            ...baseOptions,
            interval: slowTickInterval,
            onPrice: () => {
                tickTimestamps.push(Date.now());
                // Busy-wait synchronously to simulate slow (blocking) work in onPrice.
                const until = Date.now() + onPriceDelay;
                while (Date.now() < until) {
                    /* noop */
                }
            }
        });

        generator.start();
        vi.advanceTimersByTime(slowTickInterval * 3);
        generator.stop();

        expect(tickTimestamps.length).toBeGreaterThanOrEqual(2);
        for (let i = 1; i < tickTimestamps.length; i++) {
            const gap = tickTimestamps[i]! - tickTimestamps[i - 1]!;
            // Each tick must wait for the previous onPrice to finish, so consecutive ticks
            // can't land closer together than onPrice's own blocking time.
            expect(gap).toBeGreaterThanOrEqual(onPriceDelay);
        }
    });
});
