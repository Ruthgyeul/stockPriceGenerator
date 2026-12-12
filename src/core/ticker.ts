/** Calls a function at a fixed interval until stopped; see {@link createTicker}. */
export interface Ticker {
    /** Starts ticking one interval from now; does nothing while running. */
    start(): void;
    /** Stops ticking; `start` begins a fresh schedule. Safe to call from `onTick`. */
    stop(): void;
    readonly running: boolean;
}

/**
 * Creates a stopped ticker that calls `onTick` every `interval` milliseconds. Ticks are
 * due at fixed slots so time spent in `onTick` does not add drift; after a stall (a
 * slow callback or a suspended process) the schedule restarts from now instead of
 * bursting the missed ticks.
 */
export function createTicker(interval: number, onTick: () => void): Ticker {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let dueAt = 0;

    const schedule = (): void => {
        const now = Date.now();
        dueAt = dueAt + interval <= now ? now + interval : dueAt + interval;
        timer = setTimeout(fire, dueAt - now);
    };

    function fire(): void {
        onTick();
        // onTick may have stopped the ticker; only a still-pending run reschedules.
        if (timer !== undefined) schedule();
    }

    return {
        start() {
            if (timer !== undefined) return;
            dueAt = Date.now();
            schedule();
        },
        stop() {
            clearTimeout(timer);
            timer = undefined;
        },
        get running() {
            return timer !== undefined;
        }
    };
}
