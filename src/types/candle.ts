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
    /** Shares traded in the bar; larger moves trade more. */
    volume: number;
    /** Epoch milliseconds of the bar's start, present when `startDate` is set. */
    timestamp?: number;
}

/** Options of {@link getCandles}: series options without the continuous-only ones. */
export interface CandleOptions extends Omit<
    StockPriceOptions,
    'interval' | 'onStart' | 'onPrice' | 'onTick' | 'onStop' | 'onComplete' | 'onError'
> {
    /** Number of candles. @defaultValue 100 */
    length?: number;
    /**
     * Price steps simulated inside each candle; high and low come from this path.
     * More steps give more realistic wicks at a linear cost.
     * @defaultValue 20
     */
    subSteps?: number;
    /** Average volume of a candle. @defaultValue 1000000 */
    baseVolume?: number;
    /**
     * Log-normal spread of volume around `baseVolume`; 0 makes volume depend only on
     * the size of each candle's move.
     * @defaultValue 0.5
     */
    volumeVolatility?: number;
}

/** Result of {@link getCandles}. */
export interface CandleResult {
    candles: Candle[];
}
