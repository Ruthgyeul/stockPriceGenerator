import { describe, expect, test, vi } from 'vitest';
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

    test('two independent continuous generators with the same seed produce the same price sequence', () =>
        new Promise<void>((done) => {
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

            setTimeout(() => {
                generatorA.stop();
                generatorB.stop();

                expect(pricesA.length).toBeGreaterThan(0);
                expect(pricesA).toEqual(pricesB);
                done();
            }, 200);
        }));

    test('getStockPrices throws synchronously for negative volatility', () => {
        expect(() => getStockPrices({ startPrice: 10000, length: 5, volatility: -1 })).toThrow(
            'Volatility must be a non-negative number'
        );
    });

    test('getContStockPrices reports the error via onError instead of throwing', () =>
        new Promise<void>((done) => {
            const onError = vi.fn();
            const generator = getContStockPrices({
                ...baseOptions,
                volatility: -1,
                onError
            });

            generator.start();

            setTimeout(() => {
                generator.stop();
                expect(onError).toHaveBeenCalledWith(expect.any(Error));
                done();
            }, 100);
        }));

    test('pause() stops ticking and continue() resumes it', () =>
        new Promise<void>((done) => {
            const onPrice = vi.fn();
            const generator = getContStockPrices({ ...baseOptions, onPrice });

            generator.start();

            setTimeout(() => {
                generator.pause();
                const callsAfterPause = onPrice.mock.calls.length;
                expect(callsAfterPause).toBeGreaterThan(0);

                setTimeout(() => {
                    // No ticks should have happened while paused
                    expect(onPrice.mock.calls.length).toBe(callsAfterPause);

                    generator.continue();
                    setTimeout(() => {
                        generator.stop();
                        expect(onPrice.mock.calls.length).toBeGreaterThan(callsAfterPause);
                        done();
                    }, 100);
                }, 100);
            }, 100);
        }));

    test('continue() is a no-op while already running', () => {
        const generator = getContStockPrices(baseOptions);
        generator.start();
        expect(() => generator.continue()).not.toThrow();
        generator.stop();
    });

    test('does not schedule the next tick until a slow onPrice callback returns', () =>
        new Promise<void>((done) => {
            const tickTimestamps: number[] = [];
            const slowTickInterval = 30;
            const onPriceDelay = 80; // longer than the interval, so overlap would show up as bunched-up timestamps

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

            setTimeout(
                () => {
                    generator.stop();

                    expect(tickTimestamps.length).toBeGreaterThanOrEqual(2);

                    for (let i = 1; i < tickTimestamps.length; i++) {
                        const gap = tickTimestamps[i]! - tickTimestamps[i - 1]!;
                        // Each tick should wait for the previous onPrice to finish before the next
                        // interval starts counting down, so consecutive ticks can't land closer
                        // together than onPrice's own blocking time.
                        expect(gap).toBeGreaterThanOrEqual(onPriceDelay);
                    }

                    done();
                },
                onPriceDelay * 3 + 100
            );
        }));
});
