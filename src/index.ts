import type { StockPriceOptions, StockPriceResult, StockPriceGenerator } from './types';
import { algorithms } from './utils/algorithm/algorithms';
import { minMaxCheck } from './utils/minMaxCheck';
import { killStock } from './utils/killStock';
import { createAuxiliaryRandom } from './random/rng';
import { applyStep } from './utils/applyStep';
import { resolveOptions } from './core/options';
import type { ResolvedOptions } from './core/options';
import { validateOptions } from './utils/validateOptions';
import { outputType } from './utils/outputType';

// True when min/max bounds are in effect: bounds are ignored once delisting is
// enabled, and (0, 0) means "unbounded".
function hasBounds(options: ResolvedOptions): boolean {
    return !options.delisting && !(options.min === 0 && options.max === 0);
}

// Single source of truth for "what's the next price" used by both the one-shot
// array generator and the continuous generator, so the two APIs can't drift apart.
// `tick` is the 1-based index of the price being generated; it advances the seed.
function computeNextPrice(currentPrice: number, options: ResolvedOptions, tick: number): number {
    const { volatility, seed, min, max, step } = options;

    if (volatility < 0) {
        throw new Error('Volatility must be a non-negative number');
    }

    const selectedAlgorithm = algorithms[options.algorithm];
    let nextPrice = selectedAlgorithm({
        currentPrice,
        volatility,
        drift: options.drift,
        seed: seed !== undefined ? seed + tick : undefined,
        min,
        max,
        delisting: options.delisting,
        dataType: options.dataType,
        longTermMean: options.longTermMean,
        reversionSpeed: options.reversionSpeed,
        jumpIntensity: options.jumpIntensity,
        jumpMean: options.jumpMean,
        jumpVolatility: options.jumpVolatility
    });

    // Apply step size discretization if specified, keeping the result inside the bounds.
    if (step && step > 0) {
        nextPrice = applyStep(nextPrice, step, hasBounds(options) ? { min, max } : undefined);
    }

    return nextPrice;
}

// The first value of a series goes through the same constraints and formatting as
// every generated tick, so it never shows more precision than the rest of the data.
function computeStartPrice(options: ResolvedOptions): number {
    const { startPrice, seed, min, max, delisting, dataType, step } = options;

    const constrained = delisting
        ? killStock(startPrice)
        : minMaxCheck(min, max, startPrice, createAuxiliaryRandom(seed));
    const formatted = outputType(constrained, dataType);

    if (step && step > 0) {
        return applyStep(formatted, step, hasBounds(options) ? { min, max } : undefined);
    }
    return formatted;
}

class StockPriceGeneratorImpl implements StockPriceGenerator {
    private currentPrice: number; // Current stock price
    private previousPrice: number | null; // Price before the current one
    private readonly interval: number; // Interval in milliseconds
    private timer: ReturnType<typeof setTimeout> | null; // Timer ID
    private readonly options: StockPriceOptions; // Options as given (callbacks are read from here)
    private readonly resolved: ResolvedOptions; // Options with defaults applied
    private tick: number; // Number of prices generated so far, used to advance the seed
    private paused = false; // Started and then paused; stop() must still end the run
    private nextTickAt = 0; // Wall-clock time (ms) the next tick is scheduled for
    private runId = 0; // Bumped by pause() and stop() so an in-flight tick knows not to reschedule

    constructor(options: StockPriceOptions) {
        validateOptions(options);

        this.options = options;
        this.resolved = resolveOptions(options);
        this.currentPrice = computeStartPrice(this.resolved);
        this.previousPrice = null;
        this.interval = this.resolved.interval;
        this.timer = null;
        this.tick = 0;
    }

    generateNextPrice(): number {
        // Advance the seed every tick; otherwise a fixed seed would make every
        // continuous tick resolve to the exact same "random" draw forever.
        this.tick += 1;
        return computeNextPrice(this.currentPrice, this.resolved, this.tick);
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

export function getStockPrices(options: StockPriceOptions): StockPriceResult {
    validateOptions(options);
    const resolved = resolveOptions(options);

    let currentPrice = computeStartPrice(resolved);
    const data: number[] = [currentPrice];

    for (let i = 1; i < resolved.length; i++) {
        currentPrice = computeNextPrice(currentPrice, resolved, i);
        data.push(currentPrice);
    }

    return {
        data,
        price: currentPrice,
        previousPrice: data.length > 1 ? data[data.length - 2] : undefined
    };
}

export function getContStockPrices(options: StockPriceOptions): StockPriceGenerator {
    return new StockPriceGeneratorImpl(options);
}

export * from './types';
