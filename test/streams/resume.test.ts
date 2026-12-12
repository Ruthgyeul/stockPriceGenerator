import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getContStockPrices } from '../../src';

describe('resume', () => {
    beforeEach(() => {
        vi.useFakeTimers();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it.each(['resume', 'continue'] as const)('%s() restarts a paused generator', (method) => {
        const prices: number[] = [];
        const generator = getContStockPrices({
            startPrice: 100,
            seed: 1,
            interval: 10,
            onPrice: (price) => prices.push(price)
        });
        generator.start();
        vi.advanceTimersByTime(20);
        generator.pause();
        vi.advanceTimersByTime(50);
        expect(prices).toHaveLength(2);

        generator[method]();
        vi.advanceTimersByTime(20);
        generator.stop();
        expect(prices).toHaveLength(4);
    });

    it('does nothing before start', () => {
        const onPrice = vi.fn();
        const generator = getContStockPrices({ startPrice: 100, interval: 10, onPrice });
        generator.resume();
        vi.advanceTimersByTime(50);
        expect(onPrice).not.toHaveBeenCalled();
    });

    it('produces the same series whichever name is used', () => {
        const run = (method: 'resume' | 'continue') => {
            const prices: number[] = [];
            const generator = getContStockPrices({
                startPrice: 100,
                seed: 8,
                interval: 10,
                onPrice: (price) => prices.push(price)
            });
            generator.start();
            vi.advanceTimersByTime(30);
            generator.pause();
            generator[method]();
            vi.advanceTimersByTime(30);
            generator.stop();
            return prices;
        };
        expect(run('resume')).toEqual(run('continue'));
    });
});
