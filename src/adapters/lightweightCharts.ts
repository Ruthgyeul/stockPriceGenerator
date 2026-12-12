import type { Candle } from '../types/candle';
import type { StockPriceResult } from '../types/result';
import type { PriceTick } from '../types/tick';

// Adapters for TradingView lightweight-charts. The shapes mirror its LineData,
// CandlestickData, and HistogramData so no dependency on the library is needed.
// `time` is in UTC seconds when the data has timestamps; otherwise it is the index,
// which keeps points ordered but shows 1970 dates on a time axis.

/** A point for a line or area series. */
export interface LightweightLinePoint {
    time: number;
    value: number;
}

/** A bar for a candlestick or bar series. */
export interface LightweightCandle {
    time: number;
    open: number;
    high: number;
    low: number;
    close: number;
}

/** A bar for a histogram series, such as volume under a price chart. */
export interface LightweightHistogramPoint {
    time: number;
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
export function toLightweightLineData(
    result: Pick<StockPriceResult, 'data' | 'timestamps'>
): LightweightLinePoint[] {
    return result.data.map((value, index) => ({
        time: toTime(result.timestamps?.[index], index),
        value
    }));
}

/**
 * One line point from a streamed tick, for `series.update` in real time.
 * Without a timestamp the tick index is used as the time.
 */
export function toLightweightLinePoint(tick: PriceTick): LightweightLinePoint {
    return { time: toTime(tick.timestamp, tick.tick), value: tick.price };
}

/** Candlestick series data from {@link getCandles} candles. */
export function toLightweightCandleData(candles: readonly Candle[]): LightweightCandle[] {
    return candles.map(({ open, high, low, close, timestamp }, index) => ({
        time: toTime(timestamp, index),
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
export function toLightweightVolumeData(
    candles: readonly Candle[],
    colors?: VolumeColors
): LightweightHistogramPoint[] {
    return candles.map(({ open, close, volume, timestamp }, index) => {
        const point: LightweightHistogramPoint = { time: toTime(timestamp, index), value: volume };
        if (colors) point.color = close >= open ? colors.up : colors.down;
        return point;
    });
}
