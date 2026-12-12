import type { StockPriceOptions, StockPriceResult, StockPriceGenerator, DataType } from './types';
import { algorithms } from './utils/algorithm/algorithms';
import type { Algorithm as AlgorithmType } from './utils/algorithm/algorithms';
import { minMaxCheck } from './utils/minMaxCheck';
import { killStock } from './utils/killStock';
import { auxiliaryRandom } from './utils/seed';
import { applyStep } from './utils/applyStep';
import { DEFAULTS } from './core/defaults';
import { validateOptions } from './utils/validateOptions';
import { outputType } from './utils/outputType';

interface NextPriceParams {
    currentPrice: number;
    volatility: number;
    drift: number;
    algorithm: AlgorithmType;
    seed?: number;
    min: number;
    max: number;
    delisting: boolean;
    dataType: DataType;
    step?: number;
    longTermMean?: number;
    reversionSpeed?: number;
    jumpIntensity?: number;
    jumpMean?: number;
    jumpVolatility?: number;
}

// Single source of truth for "what's the next price" used by both the one-shot
// array generator and the continuous generator, so the two APIs can't drift apart.
function computeNextPrice(params: NextPriceParams): number {
    const {
        currentPrice,
        volatility,
        drift,
        algorithm,
        seed,
        min,
        max,
        delisting,
        dataType,
        step,
        longTermMean,
        reversionSpeed,
        jumpIntensity,
        jumpMean,
        jumpVolatility
    } = params;

    if (volatility < 0) {
        throw new Error('Volatility must be a non-negative number');
    }

    const selectedAlgorithm = algorithms[algorithm];
    let nextPrice = selectedAlgorithm({
        currentPrice,
        volatility,
        drift,
        seed,
        min,
        max,
        delisting,
        dataType,
        longTermMean,
        reversionSpeed,
        jumpIntensity,
        jumpMean,
        jumpVolatility
    });

    // Apply step size discretization if specified, keeping the result inside the
    // bounds (min/max are ignored once delisting is enabled, as in the models).
    if (step && step > 0) {
        const bounded = !delisting && !(min === 0 && max === 0);
        nextPrice = applyStep(nextPrice, step, bounded ? { min, max } : undefined);
    }

    return nextPrice;
}

interface StartPriceParams {
    startPrice: number;
    seed?: number;
    min: number;
    max: number;
    delisting: boolean;
    dataType: DataType;
    step?: number;
}

// The first value of a series goes through the same constraints and formatting as
// every generated tick, so it never shows more precision than the rest of the data.
function computeStartPrice(params: StartPriceParams): number {
    const { startPrice, seed, min, max, delisting, dataType, step } = params;
    const bounded = !delisting && !(min === 0 && max === 0);

    const constrained = delisting
        ? killStock(startPrice)
        : minMaxCheck(min, max, startPrice, auxiliaryRandom(seed));
    const formatted = outputType(constrained, dataType);

    if (step && step > 0) {
        return applyStep(formatted, step, bounded ? { min, max } : undefined);
    }
    return formatted;
}

class StockPriceGeneratorImpl implements StockPriceGenerator {
    private currentPrice: number; // Current stock price
    private previousPrice: number | null; // Price before the current one
    private readonly interval: number; // Interval in milliseconds
    private timer: ReturnType<typeof setTimeout> | null; // Timer ID
    private readonly options: StockPriceOptions; // Options for the generator
    private tick: number; // Number of prices generated so far, used to advance the seed
    private paused = false; // Started and then paused; stop() must still end the run
    private nextTickAt = 0; // Wall-clock time (ms) the next tick is scheduled for
    private runId = 0; // Bumped by pause() and stop() so an in-flight tick knows not to reschedule

    constructor(options: StockPriceOptions) {
        validateOptions(options);

        this.options = {
            volatility: DEFAULTS.volatility,
            drift: DEFAULTS.drift,
            algorithm: DEFAULTS.algorithm,
            interval: DEFAULTS.interval,
            ...options
        };

        const {
            startPrice,
            seed,
            min = DEFAULTS.min,
            max = DEFAULTS.max,
            delisting = DEFAULTS.delisting,
            dataType = DEFAULTS.dataType,
            step
        } = this.options;
        this.currentPrice = computeStartPrice({
            startPrice,
            seed,
            min,
            max,
            delisting,
            dataType,
            step
        });
        this.previousPrice = null;
        this.interval = this.options.interval || DEFAULTS.interval;
        this.timer = null;
        this.tick = 0;
    }

    generateNextPrice(): number {
        const {
            volatility = DEFAULTS.volatility,
            drift = DEFAULTS.drift,
            algorithm = DEFAULTS.algorithm,
            seed,
            step,
            min = DEFAULTS.min,
            max = DEFAULTS.max,
            delisting = DEFAULTS.delisting,
            dataType = DEFAULTS.dataType,
            longTermMean,
            reversionSpeed,
            jumpIntensity,
            jumpMean,
            jumpVolatility
        } = this.options;

        // Advance the seed every tick; otherwise a fixed seed would make every
        // continuous tick resolve to the exact same "random" draw forever.
        this.tick += 1;

        return computeNextPrice({
            currentPrice: this.currentPrice,
            volatility,
            drift,
            algorithm,
            seed: seed !== undefined ? seed + this.tick : undefined,
            min,
            max,
            delisting,
            dataType,
            step,
            longTermMean: longTermMean ?? this.options.startPrice,
            reversionSpeed,
            jumpIntensity,
            jumpMean,
            jumpVolatility
        });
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

    const {
        startPrice,
        length = DEFAULTS.length,
        volatility = DEFAULTS.volatility,
        drift = DEFAULTS.drift,
        algorithm = DEFAULTS.algorithm,
        seed,
        min = DEFAULTS.min,
        max = DEFAULTS.max,
        delisting = DEFAULTS.delisting,
        dataType = DEFAULTS.dataType,
        step,
        longTermMean,
        reversionSpeed,
        jumpIntensity,
        jumpMean,
        jumpVolatility
    } = options;

    let currentPrice = computeStartPrice({
        startPrice,
        seed,
        min,
        max,
        delisting,
        dataType,
        step
    });
    const data: number[] = [currentPrice];

    for (let i = 1; i < length; i++) {
        currentPrice = computeNextPrice({
            currentPrice,
            volatility,
            drift,
            algorithm,
            seed: seed !== undefined ? seed + i : undefined,
            min,
            max,
            delisting,
            dataType,
            step,
            longTermMean: longTermMean ?? startPrice,
            reversionSpeed,
            jumpIntensity,
            jumpMean,
            jumpVolatility
        });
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
