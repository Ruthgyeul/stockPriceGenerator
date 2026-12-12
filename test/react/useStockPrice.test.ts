// @vitest-environment jsdom
import { createElement, StrictMode } from 'react';
import type { ReactNode } from 'react';
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getStockPrices, StockPriceOptionsError } from '../../src';
import { useStockPrice } from '../../src/react';
import type { UseStockPriceOptions } from '../../src/react';

const INTERVAL = 100;
const BASE: UseStockPriceOptions = { startPrice: 100, interval: INTERVAL, seed: 7 };

function advance(ticks: number): void {
    act(() => {
        vi.advanceTimersByTime(INTERVAL * ticks);
    });
}

describe('useStockPrice', () => {
    beforeEach(() => {
        vi.useFakeTimers();
    });
    afterEach(() => {
        vi.useRealTimers();
    });

    it('starts at the start price and follows the seeded series', () => {
        const { result } = renderHook(() => useStockPrice(BASE));
        expect(result.current.price).toBe(100);
        expect(result.current.previousPrice).toBeUndefined();
        expect(result.current.status).toBe('running');

        advance(5);
        const expected = getStockPrices({ startPrice: 100, seed: 7, length: 6 }).data;
        expect(result.current.history.map((tick) => tick.price)).toEqual(expected);
        expect(result.current.price).toBe(expected[5]);
        expect(result.current.previousPrice).toBe(expected[4]);
        expect(result.current.tick.tick).toBe(5);
    });

    it('keeps only historyLength ticks', () => {
        const { result } = renderHook(() => useStockPrice({ ...BASE, historyLength: 3 }));
        advance(10);
        expect(result.current.history.map((tick) => tick.tick)).toEqual([8, 9, 10]);
    });

    it('waits for start when autoStart is false', () => {
        const { result } = renderHook(() => useStockPrice({ ...BASE, autoStart: false }));
        advance(3);
        expect(result.current.status).toBe('idle');
        expect(result.current.tick.tick).toBe(0);
        act(() => {
            result.current.start();
        });
        advance(2);
        expect(result.current.status).toBe('running');
        expect(result.current.tick.tick).toBe(2);
    });

    it('pauses, resumes, and stops', () => {
        const { result } = renderHook(() => useStockPrice(BASE));
        advance(2);
        act(() => {
            result.current.pause();
        });
        advance(5);
        expect(result.current.status).toBe('paused');
        expect(result.current.tick.tick).toBe(2);

        act(() => {
            result.current.resume();
        });
        advance(1);
        expect(result.current.tick.tick).toBe(3);

        act(() => {
            result.current.stop();
        });
        advance(5);
        expect(result.current.status).toBe('stopped');
        expect(result.current.tick.tick).toBe(3);
        act(() => {
            result.current.resume();
            result.current.start();
        });
        expect(result.current.status).toBe('stopped');
    });

    it('stops by itself after length ticks', () => {
        const { result } = renderHook(() => useStockPrice({ ...BASE, length: 3 }));
        advance(10);
        expect(result.current.status).toBe('stopped');
        expect(result.current.history).toHaveLength(3);
        const single = renderHook(() => useStockPrice({ ...BASE, length: 1 }));
        expect(single.result.current.status).toBe('stopped');
    });

    it('resets with the options of the latest render', () => {
        const { result, rerender } = renderHook(
            (props: UseStockPriceOptions) => useStockPrice(props),
            {
                initialProps: BASE
            }
        );
        advance(3);
        rerender({ ...BASE, startPrice: 500 });
        // New options alone do not restart the series.
        expect(result.current.tick.tick).toBe(3);
        act(() => {
            result.current.reset();
        });
        expect(result.current.price).toBe(500);
        expect(result.current.history).toHaveLength(1);
        expect(result.current.status).toBe('running');
        advance(1);
        expect(result.current.tick.tick).toBe(1);

        rerender({ ...BASE, autoStart: false });
        act(() => {
            result.current.reset();
        });
        expect(result.current.status).toBe('idle');
    });

    it('stops the timer on unmount', () => {
        const { unmount } = renderHook(() => useStockPrice(BASE));
        unmount();
        expect(vi.getTimerCount()).toBe(0);
    });

    it('keeps one running series under StrictMode', () => {
        const wrapper = ({ children }: { children: ReactNode }) =>
            createElement(StrictMode, null, children);
        const { result } = renderHook(() => useStockPrice(BASE), { wrapper });
        advance(3);
        expect(result.current.tick.tick).toBe(3);
        expect(vi.getTimerCount()).toBe(1);
    });

    it('throws invalid options during render', () => {
        const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
        expect(() => renderHook(() => useStockPrice({ startPrice: -1 }))).toThrow(
            StockPriceOptionsError
        );
        expect(() => renderHook(() => useStockPrice({ ...BASE, historyLength: 0 }))).toThrow(
            RangeError
        );
        spy.mockRestore();
    });
});
