import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { PriceTick } from '../types/tick';
import { createPriceController } from './priceController';
import type { PriceControllerOptions, PriceStatus } from './priceController';

/** Options of {@link useStockPrice}: stream options plus history and auto-start. */
export interface UseStockPriceOptions extends PriceControllerOptions {
    /** Start ticking on mount; otherwise call `start`. @defaultValue true */
    autoStart?: boolean;
}

/** What {@link useStockPrice} returns. */
export interface UseStockPriceResult {
    /** The latest price. */
    price: number;
    /** The price before it, or `undefined` for the start price. */
    previousPrice: number | undefined;
    /** The latest tick, with its change and change percent. */
    tick: PriceTick;
    /** Recent ticks, oldest first, for charts and tables. */
    history: readonly PriceTick[];
    status: PriceStatus;
    /** Starts an idle series. */
    start: () => void;
    pause: () => void;
    resume: () => void;
    /** Ends the series; `reset` starts a new one. */
    stop: () => void;
    /** Starts over from the start price with the options of the latest render. */
    reset: () => void;
}

/**
 * Streams simulated prices into a React component, one tick every `interval`
 * milliseconds. Options are read on mount and on `reset`; to switch to new options,
 * call `reset` or remount the component with a different `key`. The timer stops while
 * the component is unmounted, and a seeded series matches {@link getStockPrices}.
 *
 * @throws StockPriceOptionsError when an option is invalid (during render, so an
 *   error boundary can catch it).
 *
 * @example
 * ```tsx
 * function Ticker() {
 *     const { price, tick, pause, resume, status } = useStockPrice({
 *         startPrice: 100,
 *         interval: 1000
 *     });
 *     return <span>{price} ({tick.changePercent.toFixed(2)}%)</span>;
 * }
 * ```
 */
export function useStockPrice(options: UseStockPriceOptions): UseStockPriceResult {
    const latestOptions = useRef(options);
    useEffect(() => {
        latestOptions.current = options;
    });

    const [controller] = useState(() => createPriceController(options));
    const snapshot = useSyncExternalStore(
        controller.subscribe,
        controller.getSnapshot,
        controller.getSnapshot
    );

    const autoStart = options.autoStart ?? true;
    useEffect(() => {
        if (autoStart) controller.start();
        controller.attach();
        return () => {
            controller.detach();
        };
    }, [controller, autoStart]);

    const reset = useCallback(() => {
        controller.reset(latestOptions.current);
        if (latestOptions.current.autoStart ?? true) controller.start();
    }, [controller]);

    return {
        price: snapshot.tick.price,
        previousPrice: snapshot.tick.previousPrice,
        tick: snapshot.tick,
        history: snapshot.history,
        status: snapshot.status,
        start: controller.start,
        pause: controller.pause,
        resume: controller.resume,
        stop: controller.stop,
        reset
    };
}
