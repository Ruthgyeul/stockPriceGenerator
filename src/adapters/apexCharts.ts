import type { Candle } from '../types/candle';
import type { StockPriceResult } from '../types/result';

// Adapters for ApexCharts series. `x` is epoch milliseconds when the data has
// timestamps (use `xaxis: { type: 'datetime' }`), otherwise the index (use
// `type: 'numeric'`).

/** A line series point. */
export interface ApexLinePoint {
    x: number;
    y: number;
}

/** A candlestick point: `y` is `[open, high, low, close]`. */
export interface ApexCandlePoint {
    x: number;
    y: [open: number, high: number, low: number, close: number];
}

/** A named ApexCharts series. */
export interface ApexSeries<Point> {
    name: string;
    data: Point[];
}

/**
 * A line series from a {@link getStockPrices} result.
 * @param name - Legend name of the series. @defaultValue 'Price'
 */
export function toApexLineSeries(
    result: Pick<StockPriceResult, 'data' | 'timestamps'>,
    name = 'Price'
): ApexSeries<ApexLinePoint> {
    return {
        name,
        data: result.data.map((y, index) => ({ x: result.timestamps?.[index] ?? index, y }))
    };
}

/**
 * A candlestick series from {@link getCandles} candles.
 * @param name - Legend name of the series. @defaultValue 'Price'
 */
export function toApexCandleSeries(
    candles: readonly Candle[],
    name = 'Price'
): ApexSeries<ApexCandlePoint> {
    return {
        name,
        data: candles.map(({ open, high, low, close, timestamp }, index) => ({
            x: timestamp ?? index,
            y: [open, high, low, close]
        }))
    };
}
