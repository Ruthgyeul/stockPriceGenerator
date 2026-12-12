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
});
