import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { getContStockPrices } from '../src';
import type { StockPriceOptions } from '../src';

describe('continuous generator lifecycle', () => {
    const baseOptions: StockPriceOptions = {
        startPrice: 10000,
        interval: 20,
        seed: 42
    };

    beforeEach(() => {
        vi.useFakeTimers();
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.restoreAllMocks();
    });

    test('fires onStop and onComplete when stopping a paused generator', () => {
        const onStop = vi.fn();
        const onComplete = vi.fn();
        const generator = getContStockPrices({ ...baseOptions, onStop, onComplete });

        generator.start();
        vi.advanceTimersByTime(40);
        generator.pause();
        generator.stop();

        expect(onStop).toHaveBeenCalledTimes(1);
        expect(onComplete).toHaveBeenCalledTimes(1);
    });

    test('fires stop callbacks only once for repeated stop calls', () => {
        const onStop = vi.fn();
        const generator = getContStockPrices({ ...baseOptions, onStop });

        generator.start();
        generator.pause();
        generator.stop();
        generator.stop();

        expect(onStop).toHaveBeenCalledTimes(1);
    });

    test('does not fire stop callbacks for a generator that never started', () => {
        const onStop = vi.fn();
        const generator = getContStockPrices({ ...baseOptions, onStop });

        generator.stop();

        expect(onStop).not.toHaveBeenCalled();
    });

    test('ignores continue() before start()', () => {
        const onPrice = vi.fn();
        const generator = getContStockPrices({ ...baseOptions, onPrice });

        generator.continue();
        vi.advanceTimersByTime(100);

        expect(onPrice).not.toHaveBeenCalled();
    });

    test('ignores continue() after stop()', () => {
        const onPrice = vi.fn();
        const generator = getContStockPrices({ ...baseOptions, onPrice });

        generator.start();
        generator.stop();
        generator.continue();
        vi.advanceTimersByTime(100);

        expect(onPrice).not.toHaveBeenCalled();
    });

    test('keeps ticking when onError itself throws', () => {
        const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
        const onPrice = vi.fn(() => {
            throw new Error('onPrice failed');
        });
        const onError = vi.fn(() => {
            throw new Error('onError failed');
        });
        const generator = getContStockPrices({ ...baseOptions, onPrice, onError });

        generator.start();
        vi.advanceTimersByTime(100);
        generator.stop();

        expect(onPrice).toHaveBeenCalledTimes(5);
        expect(onError).toHaveBeenCalledTimes(5);
        expect(consoleError).toHaveBeenCalledWith(
            'stockprice-generator: onError callback threw',
            expect.any(Error)
        );
    });

    test('wraps non-Error throws in an Error before calling onError', () => {
        const onError = vi.fn();
        const generator = getContStockPrices({
            ...baseOptions,
            onPrice: () => {
                throw 'plain string';
            },
            onError
        });

        generator.start();
        vi.advanceTimersByTime(20);
        generator.stop();

        const reported = onError.mock.calls[0]![0] as Error;
        expect(reported).toBeInstanceOf(Error);
        expect(reported.message).toBe('plain string');
        expect(reported.cause).toBe('plain string');
    });

    test('logs tick errors to the console when no onError is set', () => {
        const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
        const generator = getContStockPrices({
            ...baseOptions,
            onPrice: () => {
                throw new Error('onPrice failed');
            }
        });

        generator.start();
        vi.advanceTimersByTime(40);
        generator.stop();

        expect(consoleError).toHaveBeenCalledTimes(2);
        expect(consoleError).toHaveBeenCalledWith(
            'stockprice-generator: error while generating a price',
            expect.objectContaining({ message: 'onPrice failed' })
        );
    });

    test('keeps ticks on the interval grid when each tick takes time', () => {
        const startedAt = Date.now();
        const tickOffsets: number[] = [];
        const generator = getContStockPrices({
            ...baseOptions,
            onPrice: () => {
                tickOffsets.push(Date.now() - startedAt);
                // Simulate 5ms of work inside every tick.
                vi.setSystemTime(Date.now() + 5);
            }
        });

        generator.start();
        vi.advanceTimersByTime(20 * 100);
        generator.stop();

        // Tick n fires at n * interval on the wall clock; without compensation the 5ms
        // of work would push tick n to n * 25.
        expect(tickOffsets.length).toBeGreaterThanOrEqual(100);
        expect(tickOffsets).toEqual(tickOffsets.map((_, index) => 20 * (index + 1)));
    });

    test('skips missed slots instead of bursting after a long tick', () => {
        const startedAt = Date.now();
        const tickOffsets: number[] = [];
        const generator = getContStockPrices({
            ...baseOptions,
            onPrice: () => {
                tickOffsets.push(Date.now() - startedAt);
                if (tickOffsets.length === 1) {
                    // One tick blocks for 3.5 intervals.
                    vi.setSystemTime(Date.now() + 70);
                }
            }
        });

        generator.start();
        vi.advanceTimersByTime(20 * 10);
        generator.stop();

        expect(tickOffsets.slice(0, 3)).toEqual([20, 100, 120]);
    });

    test('re-anchors the schedule when the wall clock moves backwards', () => {
        const onPrice = vi.fn(() => {
            if (onPrice.mock.calls.length === 1) {
                vi.setSystemTime(Date.now() - 60_000);
            }
        });
        const generator = getContStockPrices({ ...baseOptions, onPrice });

        generator.start();
        vi.advanceTimersByTime(20 * 3);
        generator.stop();

        // Without re-anchoring the second tick would wait a full minute.
        expect(onPrice).toHaveBeenCalledTimes(3);
    });

    test('stops for good when stop() is called from onPrice', () => {
        const onStop = vi.fn();
        const onPrice = vi.fn(() => {
            if (onPrice.mock.calls.length === 3) generator.stop();
        });
        const generator = getContStockPrices({ ...baseOptions, onPrice, onStop });

        generator.start();
        vi.advanceTimersByTime(20 * 10);

        expect(onPrice).toHaveBeenCalledTimes(3);
        expect(onStop).toHaveBeenCalledTimes(1);
        expect(vi.getTimerCount()).toBe(0);
    });

    test('pauses when pause() is called from onPrice and resumes on continue()', () => {
        const onPrice = vi.fn(() => {
            if (onPrice.mock.calls.length === 2) generator.pause();
        });
        const generator = getContStockPrices({ ...baseOptions, onPrice });

        generator.start();
        vi.advanceTimersByTime(20 * 10);
        expect(onPrice).toHaveBeenCalledTimes(2);

        generator.continue();
        vi.advanceTimersByTime(20 * 3);
        generator.stop();
        expect(onPrice).toHaveBeenCalledTimes(5);
    });

    test('runs a single timer when restarted from onPrice', () => {
        const onPrice = vi.fn(() => {
            if (onPrice.mock.calls.length === 1) {
                generator.stop();
                generator.start();
            }
        });
        const generator = getContStockPrices({ ...baseOptions, onPrice });

        generator.start();
        vi.advanceTimersByTime(20);
        expect(vi.getTimerCount()).toBe(1);
        generator.stop();
    });
});
