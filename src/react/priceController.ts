import type { PriceTick } from '../types/tick';
import type { PriceStreamOptions } from '../streams/iterators';
import { resolveOptions } from '../core/options';
import { rejectSeriesOnlyOptions, validateOptions } from '../core/validate';
import { createTickSource } from '../core/ticks';
import type { TickSource } from '../core/ticks';
import { createTicker } from '../core/ticker';
import type { Ticker } from '../core/ticker';

/** Where a live price series is in its lifecycle. */
export type PriceStatus = 'idle' | 'running' | 'paused' | 'stopped';

/** What a live price series looks like at one moment; replaced on every change. */
export interface PriceSnapshot {
    /** The latest tick: the start price until the first interval passes. */
    tick: PriceTick;
    /** Up to `historyLength` recent ticks, oldest first, ending with `tick`. */
    history: readonly PriceTick[];
    status: PriceStatus;
}

export interface PriceControllerOptions extends PriceStreamOptions {
    /** Ticks kept in `history`. @defaultValue 100 */
    historyLength?: number;
}

/**
 * A live price series that React (or any UI) can subscribe to: snapshots are
 * immutable, and listeners hear about every change. `attach` and `detach` follow a
 * component's mount and unmount without changing the status, so a remount resumes a
 * running series.
 */
export interface PriceController {
    readonly getSnapshot: () => PriceSnapshot;
    readonly subscribe: (listener: () => void) => () => void;
    readonly start: () => void;
    readonly pause: () => void;
    readonly resume: () => void;
    readonly stop: () => void;
    /** Starts over from the start price with the given options. */
    readonly reset: (options: PriceControllerOptions) => void;
    readonly attach: () => void;
    readonly detach: () => void;
}

const DEFAULT_HISTORY_LENGTH = 100;

function checkHistoryLength(historyLength: number): void {
    if (!Number.isInteger(historyLength) || historyLength < 1) {
        throw new RangeError(
            `historyLength must be a positive integer, got ${String(historyLength)}`
        );
    }
}

interface Series {
    source: TickSource;
    interval: number;
    limit: number;
    historyLength: number;
}

function createSeries(options: PriceControllerOptions): Series & { first: PriceTick } {
    const { historyLength = DEFAULT_HISTORY_LENGTH, ...priceOptions } = options;
    checkHistoryLength(historyLength);
    validateOptions(priceOptions);
    rejectSeriesOnlyOptions(priceOptions);
    const resolved = resolveOptions(priceOptions);
    const source = createTickSource(resolved, Date.now);
    return {
        source,
        first: source.first(),
        interval: resolved.interval,
        limit: priceOptions.length ?? Number.POSITIVE_INFINITY,
        historyLength
    };
}

/** @throws StockPriceOptionsError or RangeError when an option is invalid. */
export function createPriceController(options: PriceControllerOptions): PriceController {
    const listeners = new Set<() => void>();
    let series = createSeries(options);
    let snapshot: PriceSnapshot = { tick: series.first, history: [series.first], status: 'idle' };
    let attached = false;
    let ticker: Ticker;

    const update = (next: Partial<PriceSnapshot>): void => {
        snapshot = { ...snapshot, ...next };
        for (const listener of listeners) listener();
    };

    const onTick = (): void => {
        const tick = series.source.next();
        const history = [...snapshot.history, tick].slice(-series.historyLength);
        const done = tick.tick + 1 >= series.limit;
        if (done) ticker.stop();
        update({ tick, history, status: done ? 'stopped' : snapshot.status });
    };

    const createSeriesTicker = (): Ticker => createTicker(series.interval, onTick);
    ticker = createSeriesTicker();

    // The timer runs only while the series is running and a component is attached.
    const syncTimer = (): void => {
        if (attached && snapshot.status === 'running') ticker.start();
        else ticker.stop();
    };
    const setStatus = (status: PriceStatus): void => {
        update({ status });
        syncTimer();
    };

    return {
        getSnapshot: () => snapshot,
        subscribe: (listener) => {
            listeners.add(listener);
            return () => {
                listeners.delete(listener);
            };
        },
        start: () => {
            if (snapshot.status !== 'idle') return;
            setStatus(series.limit > 1 ? 'running' : 'stopped');
        },
        pause: () => {
            if (snapshot.status === 'running') setStatus('paused');
        },
        resume: () => {
            if (snapshot.status === 'paused') setStatus('running');
        },
        stop: () => {
            if (snapshot.status !== 'stopped') setStatus('stopped');
        },
        reset: (nextOptions) => {
            const nextSeries = createSeries(nextOptions);
            ticker.stop();
            series = nextSeries;
            ticker = createSeriesTicker();
            update({ tick: series.first, history: [series.first], status: 'idle' });
        },
        attach: () => {
            attached = true;
            syncTimer();
        },
        detach: () => {
            attached = false;
            syncTimer();
        }
    };
}
