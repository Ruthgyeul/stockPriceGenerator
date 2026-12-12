import { describe, expect, it } from 'vitest';
import { getCandles, getStockPrices, iteratePrices } from '../../src';
import {
    toApexCandleSeries,
    toApexLineSeries,
    toLightweightCandleData,
    toLightweightLineData,
    toLightweightLinePoint,
    toLightweightVolumeData
} from '../../src/adapters';

const START = '2026-01-05T00:00:00Z';
const START_SECONDS = Date.parse(START) / 1000;

describe('lightweight-charts adapters', () => {
    it('uses UTC seconds when the series has timestamps', () => {
        const result = getStockPrices({ startPrice: 100, length: 3, seed: 1, startDate: START });
        const points = toLightweightLineData(result);
        expect(points.map((point) => point.value)).toEqual(result.data);
        expect(points[0]?.time).toBe(START_SECONDS);
        expect(points[1]?.time).toBe(START_SECONDS + 86_400);
    });

    it('falls back to the index without timestamps', () => {
        const points = toLightweightLineData(getStockPrices({ startPrice: 100, length: 3 }));
        expect(points.map((point) => point.time)).toEqual([0, 1, 2]);
    });

    it('converts streamed ticks one at a time', () => {
        const ticks = [...iteratePrices({ startPrice: 100, seed: 2, length: 2 })];
        expect(ticks.map(toLightweightLinePoint)).toEqual([
            { time: 0, value: ticks[0]?.price },
            { time: 1, value: ticks[1]?.price }
        ]);
        const dated = [...iteratePrices({ startPrice: 100, startDate: START, length: 1 })];
        expect(toLightweightLinePoint(dated[0] as (typeof dated)[0]).time).toBe(START_SECONDS);
    });

    it('converts candles and colors volume by direction', () => {
        const { candles } = getCandles({ startPrice: 100, length: 20, seed: 3, startDate: START });
        const bars = toLightweightCandleData(candles);
        expect(bars[0]).toEqual({
            time: START_SECONDS,
            open: candles[0]?.open,
            high: candles[0]?.high,
            low: candles[0]?.low,
            close: candles[0]?.close
        });
        const colors = { up: 'green', down: 'red' };
        const volume = toLightweightVolumeData(candles, colors);
        volume.forEach((point, index) => {
            const candle = candles[index];
            expect(point.value).toBe(candle?.volume);
            expect(point.color).toBe(
                (candle?.close ?? 0) >= (candle?.open ?? 0) ? colors.up : colors.down
            );
        });
        expect(toLightweightVolumeData(candles)[0]).not.toHaveProperty('color');
    });
});

describe('ApexCharts adapters', () => {
    it('builds a named line series with millisecond x values', () => {
        const result = getStockPrices({ startPrice: 100, length: 2, startDate: START });
        expect(toApexLineSeries(result, 'ACME')).toEqual({
            name: 'ACME',
            data: [
                { x: Date.parse(START), y: result.data[0] },
                { x: Date.parse(START) + 86_400_000, y: result.data[1] }
            ]
        });
        expect(toApexLineSeries({ data: [5, 6] })).toEqual({
            name: 'Price',
            data: [
                { x: 0, y: 5 },
                { x: 1, y: 6 }
            ]
        });
    });

    it('builds a candlestick series with OHLC tuples', () => {
        const { candles } = getCandles({ startPrice: 100, length: 2, seed: 4 });
        const series = toApexCandleSeries(candles);
        expect(series.name).toBe('Price');
        expect(series.data[1]).toEqual({
            x: 1,
            y: [candles[1]?.open, candles[1]?.high, candles[1]?.low, candles[1]?.close]
        });
    });
});

describe('branded time types', () => {
    it('accepts a branded number type for time', () => {
        type Branded = number & { readonly brand: 'UTCTimestamp' };
        const points = toLightweightLineData<Branded>({ data: [1] });
        const time: Branded = points[0]!.time;
        expect(time).toBe(0);
    });
});
