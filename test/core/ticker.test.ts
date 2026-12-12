import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createTicker } from '../../src/core/ticker';

describe('createTicker', () => {
    beforeEach(() => {
        vi.useFakeTimers();
    });
    afterEach(() => {
        vi.useRealTimers();
    });

    it('ticks every interval once started, and not twice when started twice', () => {
        const onTick = vi.fn();
        const ticker = createTicker(100, onTick);
        expect(ticker.running).toBe(false);
        ticker.start();
        ticker.start();
        expect(ticker.running).toBe(true);
        vi.advanceTimersByTime(350);
        expect(onTick).toHaveBeenCalledTimes(3);
    });

    it('keeps fixed slots when a tick takes time', () => {
        const fired: number[] = [];
        const ticker = createTicker(100, () => {
            fired.push(Date.now());
            vi.setSystemTime(Date.now() + 30);
        });
        const start = Date.now();
        ticker.start();
        vi.advanceTimersByTime(300);
        expect(fired.map((time) => time - start)).toEqual([100, 200, 300]);
    });

    it('restarts from now after a stall instead of bursting', () => {
        const fired: number[] = [];
        const ticker = createTicker(100, () => {
            fired.push(Date.now());
            if (fired.length === 1) vi.setSystemTime(Date.now() + 350);
        });
        const start = Date.now();
        ticker.start();
        vi.advanceTimersByTime(100);
        vi.advanceTimersByTime(100);
        expect(fired.map((time) => time - start)).toEqual([100, 550]);
    });

    it('stops from inside the callback and starts a fresh schedule later', () => {
        let count = 0;
        const ticker = createTicker(100, () => {
            count += 1;
            if (count === 2) ticker.stop();
        });
        ticker.start();
        vi.advanceTimersByTime(500);
        expect(count).toBe(2);
        expect(ticker.running).toBe(false);
        ticker.start();
        vi.advanceTimersByTime(99);
        expect(count).toBe(2);
        vi.advanceTimersByTime(1);
        expect(count).toBe(3);
        ticker.stop();
    });
});
