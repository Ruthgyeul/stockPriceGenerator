import type { StockPriceOptions, StockPriceGenerator } from '../types';
import { resolveOptions } from './options';
import { validateOptions } from './validate';
import { createPriceEngine } from './engine';
import type { PriceEngine } from './engine';

class StockPriceGeneratorImpl implements StockPriceGenerator {
    private currentPrice: number; // Current stock price
    private previousPrice: number | null; // Price before the current one
    private readonly interval: number; // Interval in milliseconds
    private timer: ReturnType<typeof setTimeout> | null; // Timer ID
    private readonly options: StockPriceOptions; // Options as given (callbacks are read from here)
    private readonly engine: PriceEngine; // Computes the start price and each next price
    private tick: number; // Number of prices generated so far, used to advance the seed
    private paused = false; // Started and then paused; stop() must still end the run
    private nextTickAt = 0; // Wall-clock time (ms) the next tick is scheduled for
    private runId = 0; // Bumped by pause() and stop() so an in-flight tick knows not to reschedule

    constructor(options: StockPriceOptions) {
        validateOptions(options);

        const resolved = resolveOptions(options);
        this.options = options;
        this.engine = createPriceEngine(resolved);
        this.currentPrice = this.engine.first().price;
        this.previousPrice = null;
        this.interval = resolved.interval;
        this.timer = null;
        this.tick = 0;
    }

    private generateNextPrice(): number {
        // Advance the seed every tick; otherwise a fixed seed would make every
        // continuous tick resolve to the exact same "random" draw forever.
        this.tick += 1;
        return this.engine.next(this.currentPrice, this.tick).price;
    }

    // Ticks are chained with setTimeout instead of setInterval so a slow onPrice never
    // overlaps the next tick. Each delay is measured against a fixed target time
    // (start + n * interval) rather than "interval after the last tick finished", so the
    // time spent in a tick does not add up into long-run drift.
    private runTimer(): void {
        if (this.timer) return;

        const runId = ++this.runId;
        const tick = (): void => {
            try {
                const nextPrice = this.generateNextPrice();
                this.previousPrice = this.currentPrice;
                this.currentPrice = nextPrice;
                this.options.onPrice?.(this.currentPrice, this.previousPrice);
            } catch (error) {
                this.reportError(error);
            }
            // onPrice or onError may have paused or stopped the generator.
            if (runId !== this.runId) return;
            this.scheduleNextTick(tick);
        };

        this.nextTickAt = Date.now() + this.interval;
        this.timer = setTimeout(tick, this.interval);
    }

    private scheduleNextTick(tick: () => void): void {
        const now = Date.now();
        this.nextTickAt += this.interval;

        if (this.nextTickAt <= now) {
            // Fell behind (slow callback or blocked event loop): skip the missed slots
            // instead of firing them back to back.
            const missedSlots = Math.floor((now - this.nextTickAt) / this.interval) + 1;
            this.nextTickAt += missedSlots * this.interval;
        } else if (this.nextTickAt - now > this.interval) {
            // The wall clock moved backwards (e.g. an NTP correction): re-anchor to now.
            this.nextTickAt = now + this.interval;
        }

        this.timer = setTimeout(tick, this.nextTickAt - now);
    }

    // Errors from a tick (including a throwing onPrice) go to onError, or to the console
    // when no onError is set so they are never lost. onError itself runs in isolation:
    // if it throws, the generator logs that and keeps ticking.
    private reportError(error: unknown): void {
        const normalized =
            error instanceof Error ? error : new Error(String(error), { cause: error });
        const { onError } = this.options;
        if (!onError) {
            console.error('stockprice-generator: error while generating a price', normalized);
            return;
        }
        try {
            onError(normalized);
        } catch (callbackError) {
            console.error('stockprice-generator: onError callback threw', callbackError);
        }
    }

    start(): void {
        if (this.timer) return;
        this.paused = false;
        this.options.onStart?.();
        this.runTimer();
    }

    pause(): void {
        this.runId += 1;
        if (this.timer) {
            clearTimeout(this.timer);
            this.timer = null;
            this.paused = true;
        }
    }

    // Only a paused run can be continued: before start() or after stop() there is
    // nothing to resume, and start() is the way to begin (and fire onStart).
    continue(): void {
        if (!this.paused) return;
        this.paused = false;
        this.runTimer();
    }

    // A paused generator is still an active run, so stopping it fires onStop and
    // onComplete just like stopping a running one.
    stop(): void {
        if (!this.timer && !this.paused) return;

        this.runId += 1;
        if (this.timer) {
            clearTimeout(this.timer);
            this.timer = null;
        }
        this.paused = false;
        this.options.onStop?.();
        this.options.onComplete?.();
    }

    getCurrentPrice(): number {
        return this.currentPrice;
    }

    getPreviousPrice(): number | null {
        return this.previousPrice;
    }
}

/**
 * Creates a generator that produces one price every `interval` milliseconds once
 * started. With the same seed it emits the same prices as {@link getStockPrices}.
 *
 * @param options - Generator options; only `startPrice` is required.
 * @returns A generator with start, pause, continue, and stop controls.
 * @throws Error when `startPrice`, `length`, or `min`/`max` is invalid.
 *
 * @example
 * ```ts
 * const generator = getContStockPrices({
 *     startPrice: 10000,
 *     interval: 1000,
 *     onPrice: (price) => console.log(price)
 * });
 * generator.start();
 * ```
 */
export function getContStockPrices(options: StockPriceOptions): StockPriceGenerator {
    return new StockPriceGeneratorImpl(options);
}
