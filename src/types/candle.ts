import type { StockPriceOptions } from './options';

/** One OHLC bar. */
export interface Candle {
    /** Price at the start of the bar: the previous close, or the start price. */
    open: number;
    /** Highest price inside the bar. */
    high: number;
    /** Lowest price inside the bar. */
    low: number;
    /** Price at the end of the bar. */
    close: number;
    /** Epoch milliseconds of the bar's start, present when `startDate` is set. */
    timestamp?: number;
}

/** Options of {@link getCandles}: series options without the continuous-only ones. */
export interface CandleOptions extends Omit<
    StockPriceOptions,
    'interval' | 'onStart' | 'onPrice' | 'onStop' | 'onComplete' | 'onError'
> {
    /** Number of candles. @defaultValue 100 */
    length?: number;
    /**
     * Price steps simulated inside each candle; high and low come from this path.
     * More steps give more realistic wicks at a linear cost.
     * @defaultValue 20
     */
    subSteps?: number;
}

/** Result of {@link getCandles}. */
export interface CandleResult {
    candles: Candle[];
}
