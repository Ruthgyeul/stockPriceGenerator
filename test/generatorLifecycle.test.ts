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
        const generator = getContStockPrices({ ...baseOptions, volatility: -1 });

        generator.start();
        vi.advanceTimersByTime(40);
        generator.stop();

        expect(consoleError).toHaveBeenCalledTimes(2);
        expect(consoleError).toHaveBeenCalledWith(
            'stockprice-generator: error while generating a price',
            expect.objectContaining({ message: 'Volatility must be a non-negative number' })
        );
    });
});
