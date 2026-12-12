import type { StockPriceOptions } from '../types/options';
import type { PriceTick } from '../types/tick';
import { resolveOptions } from '../core/options';
import { rejectSeriesOnlyOptions, validateOptions } from '../core/validate';
import { createTickSource } from '../core/ticks';
import type { TickSource } from '../core/ticks';

/** Options of the iterators and streams: series options without the callbacks. */
export type PriceStreamOptions = Omit<
    StockPriceOptions,
    'onStart' | 'onPrice' | 'onTick' | 'onStop' | 'onComplete' | 'onError' | 'endPrice'
>;

// Ticks to produce: `length` when it is given, otherwise no limit.
function tickLimit(options: PriceStreamOptions): number {
    return options.length ?? Number.POSITIVE_INFINITY;
}

function* iterateTicks(source: TickSource, limit: number): Generator<PriceTick, void, undefined> {
    if (limit < 1) return;
    yield source.first();
    for (let count = 1; count < limit; count++) {
        yield source.next();
    }
}

/**
 * Iterates prices synchronously, starting with the start price as tick 0. Yields
 * `length` ticks when `length` is set and never ends otherwise, so break out of the
 * loop when done. For a seed it yields the same prices as {@link getStockPrices}.
 *
 * @throws StockPriceOptionsError when an option is invalid (on the call, not the
 *   first iteration).
 *
 * @example
 * ```ts
 * for (const { price, changePercent } of iteratePrices({ startPrice: 100, length: 5 })) {
 *     console.log(price, changePercent);
 * }
 * ```
 */
export function iteratePrices(options: PriceStreamOptions): Generator<PriceTick, void, undefined> {
    validateOptions(options);
    rejectSeriesOnlyOptions(options);
    const source = createTickSource(resolveOptions(options));
    return iterateTicks(source, tickLimit(options));
}

function delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

async function* streamTicks(
    source: TickSource,
    limit: number,
    interval: number
): AsyncGenerator<PriceTick, void, undefined> {
    if (limit < 1) return;

    // Each tick is due at start + n * interval, so time spent by the consumer does not
    // accumulate into drift. A consumer slower than the interval gets the overdue tick
    // as soon as it asks, and the schedule restarts from there instead of bursting.
    let dueAt = Date.now() + interval;
    yield source.first();

    for (let count = 1; count < limit; count++) {
        await delay(Math.max(0, dueAt - Date.now()));
        const now = Date.now();
        dueAt += interval;
        if (dueAt <= now) dueAt = now + interval;
        yield source.next();
    }
}

/**
 * Streams prices in real time as an async iterator: the start price at once, then one
 * tick every `interval` milliseconds. Yields `length` ticks when `length` is set and
 * never ends otherwise; `break` out of the loop to stop.
 *
 * @throws StockPriceOptionsError when an option is invalid (on the call).
 *
 * @example
 * ```ts
 * for await (const tick of streamPrices({ startPrice: 100, interval: 1000 })) {
 *     console.log(tick.price);
 *     if (tick.tick === 10) break;
 * }
 * ```
 */
export function streamPrices(
    options: PriceStreamOptions
): AsyncGenerator<PriceTick, void, undefined> {
    validateOptions(options);
    rejectSeriesOnlyOptions(options);
    const resolved = resolveOptions(options);
    const source = createTickSource(resolved, Date.now);
    return streamTicks(source, tickLimit(options), resolved.interval);
}
