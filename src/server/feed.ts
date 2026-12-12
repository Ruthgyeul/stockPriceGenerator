import type { PriceTick } from '../types/tick';
import type { PriceStreamOptions } from '../streams/iterators';
import { resolveOptions } from '../core/options';
import { rejectSeriesOnlyOptions, validateOptions } from '../core/validate';
import { createTickSource } from '../core/ticks';
import type { TickSource } from '../core/ticks';

/** A tick of one symbol, as sent to clients of the mock server. */
export interface SymbolTick extends PriceTick {
    symbol: string;
}

export type FeedListener = (tick: SymbolTick) => void;

/**
 * One symbol's price feed: produces a tick every `interval` milliseconds while
 * running, keeps the most recent ticks, and fans each tick out to every listener so
 * all clients of a symbol see the same prices.
 */
export interface PriceFeed {
    readonly symbol: string;
    /** The most recent tick; the start price before the first interval passes. */
    latest(): SymbolTick;
    /** Up to `limit` of the most recent ticks, oldest first. */
    history(limit?: number): SymbolTick[];
    /** Calls `listener` for every new tick until the returned function is called. */
    subscribe(listener: FeedListener): () => void;
    start(): void;
    stop(): void;
}

export interface PriceFeedConfig {
    symbol: string;
    options: PriceStreamOptions;
    /** Ticks kept for `history`. */
    historyLength: number;
    /** Called when producing a tick or notifying a listener throws. */
    onError: (error: unknown) => void;
}

/** Creates a stopped feed; throws StockPriceOptionsError for invalid options. */
export function createPriceFeed({
    symbol,
    options,
    historyLength,
    onError
}: PriceFeedConfig): PriceFeed {
    validateOptions(options);
    rejectSeriesOnlyOptions(options);
    const resolved = resolveOptions(options);
    const source: TickSource = createTickSource(resolved, Date.now);
    const limit = options.length ?? Number.POSITIVE_INFINITY;
    const listeners = new Set<FeedListener>();
    const ticks: SymbolTick[] = [{ ...source.first(), symbol }];
    let produced = 1;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let dueAt = 0;

    const record = (tick: SymbolTick): void => {
        ticks.push(tick);
        if (ticks.length > historyLength) ticks.shift();
        for (const listener of listeners) {
            try {
                listener(tick);
            } catch (error) {
                onError(error);
            }
        }
    };

    // Ticks are due at fixed slots so slow listeners do not add drift; after a stall
    // the schedule restarts from now instead of bursting the missed ticks.
    const schedule = (): void => {
        if (produced >= limit) {
            timer = undefined;
            return;
        }
        const now = Date.now();
        dueAt =
            dueAt + resolved.interval <= now ? now + resolved.interval : dueAt + resolved.interval;
        timer = setTimeout(() => {
            try {
                record({ ...source.next(), symbol });
                produced += 1;
            } catch (error) {
                onError(error);
            }
            schedule();
        }, dueAt - now);
    };

    return {
        symbol,
        latest: () => ticks[ticks.length - 1] as SymbolTick,
        history: (count = ticks.length) => ticks.slice(Math.max(0, ticks.length - count)),
        subscribe(listener) {
            listeners.add(listener);
            return () => {
                listeners.delete(listener);
            };
        },
        start() {
            if (timer) return;
            dueAt = Date.now();
            schedule();
        },
        stop() {
            clearTimeout(timer);
            timer = undefined;
            listeners.clear();
        }
    };
}
