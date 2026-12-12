const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;

/** Length of one calendar day in milliseconds. */
export const DAY_MS = 24 * HOUR_MS;

/** Duration of each supported bar or step, in milliseconds. */
export const TIMEFRAMES = {
    '1m': MINUTE_MS,
    '5m': 5 * MINUTE_MS,
    '15m': 15 * MINUTE_MS,
    '30m': 30 * MINUTE_MS,
    '1h': HOUR_MS,
    '4h': 4 * HOUR_MS,
    '1d': DAY_MS,
    '1w': 7 * DAY_MS
} as const;

/** Time between two generated prices. */
export type Timeframe = keyof typeof TIMEFRAMES;

/** Supported timeframes, shortest first. */
export const TIMEFRAME_NAMES = Object.keys(TIMEFRAMES) as Timeframe[];

export function isTimeframe(value: unknown): value is Timeframe {
    return typeof value === 'string' && Object.hasOwn(TIMEFRAMES, value);
}

export function timeframeToMs(timeframe: Timeframe): number {
    return TIMEFRAMES[timeframe];
}

/** Timeframe used when only calendar options are given. */
export const DEFAULT_TIMEFRAME: Timeframe = '1d';
