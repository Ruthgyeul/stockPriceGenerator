import type { Candle } from '../types/candle';
import type { StockPriceResult } from '../types/result';
import type { PriceTick } from '../types/tick';

// Adapters for TradingView lightweight-charts. The shapes mirror its LineData,
// CandlestickData, and HistogramData so no dependency on the library is needed.
// `time` is in UTC seconds when the data has timestamps; otherwise it is the index,
// which keeps points ordered but shows 1970 dates on a time axis. In TypeScript, pass
// the library's branded time type to get data its series accept without casts:
// `toLightweightLineData<UTCTimestamp>(result)`.

/** A point for a line or area series. */
export interface LightweightLinePoint<TimeValue extends number = number> {
    time: TimeValue;
    value: number;
}

/** A bar for a candlestick or bar series. */
export interface LightweightCandle<TimeValue extends number = number> {
    time: TimeValue;
    open: number;
    high: number;
    low: number;
    close: number;
}

/** A bar for a histogram series, such as volume under a price chart. */
export interface LightweightHistogramPoint<TimeValue extends number = number> {
    time: TimeValue;
    value: number;
    color?: string;
}

/** Colors of rising and falling volume bars. */
export interface VolumeColors {
    /** Color when the candle closes at or above its open. */
    up: string;
    /** Color when the candle closes below its open. */
    down: string;
}

const MS_PER_SECOND = 1000;

function toTime(timestamp: number | undefined, index: number): number {
    return timestamp === undefined ? index : Math.floor(timestamp / MS_PER_SECOND);
}

/**
 * Line series data from a {@link getStockPrices} result.
 * @example lineSeries.setData(toLightweightLineData(getStockPrices(options)))
 */
export function toLightweightLineData<TimeValue extends number = number>(
    result: Pick<StockPriceResult, 'data' | 'timestamps'>
): LightweightLinePoint<TimeValue>[] {
    return result.data.map((value, index) => ({
        time: toTime(result.timestamps?.[index], index) as TimeValue,
        value
    }));
}

/**
 * One line point from a streamed tick, for `series.update` in real time.
 * Without a timestamp the tick index is used as the time.
 */
export function toLightweightLinePoint<TimeValue extends number = number>(
    tick: PriceTick
): LightweightLinePoint<TimeValue> {
    return { time: toTime(tick.timestamp, tick.tick) as TimeValue, value: tick.price };
}

/** Candlestick series data from {@link getCandles} candles. */
export function toLightweightCandleData<TimeValue extends number = number>(
    candles: readonly Candle[]
): LightweightCandle<TimeValue>[] {
    return candles.map(({ open, high, low, close, timestamp }, index) => ({
        time: toTime(timestamp, index) as TimeValue,
        open,
        high,
        low,
        close
    }));
}

/**
 * Histogram data of candle volumes, colored by direction when `colors` is given.
 * @example volumeSeries.setData(toLightweightVolumeData(candles, { up: '#26a69a', down: '#ef5350' }))
 */
export function toLightweightVolumeData<TimeValue extends number = number>(
    candles: readonly Candle[],
    colors?: VolumeColors
): LightweightHistogramPoint<TimeValue>[] {
    return candles.map(({ open, close, volume, timestamp }, index) => {
        const point: LightweightHistogramPoint<TimeValue> = {
            time: toTime(timestamp, index) as TimeValue,
            value: volume
        };
        if (colors) point.color = close >= open ? colors.up : colors.down;
        return point;
    });
}
