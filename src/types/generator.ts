/**
 * A price generator that produces one price every `interval` milliseconds, created by
 * {@link getContStockPrices}.
 */
export interface StockPriceGenerator {
    /** Fires `onStart` and starts producing prices. Does nothing while running. */
    start: () => void;
    /** Stops producing prices until `resume()` is called. */
    pause: () => void;
    /** Resumes a paused generator. Does nothing unless the generator is paused. */
    resume: () => void;
    /** Same as `resume()`, kept for compatibility; prefer `resume()` in new code. */
    continue: () => void;
    /** Ends a running or paused run and fires `onStop` and `onComplete`. */
    stop: () => void;
    /** The latest price; the start price before the first tick. */
    getCurrentPrice: () => number;
    /** The price before the latest one, or `null` before the first tick. */
    getPreviousPrice: () => number | null;
}
