import type { Candle } from '../types/candle';
import type { StockPriceResult } from '../types/result';

/** Output formats of the `generate` command. */
export const OUTPUT_FORMATS = ['json', 'ndjson', 'csv'] as const;
export type OutputFormat = (typeof OUTPUT_FORMATS)[number];

export function isOutputFormat(value: string): value is OutputFormat {
    return OUTPUT_FORMATS.some((format) => format === value);
}

/** One row per price: the index, the price, and its timestamp when there is one. */
interface SeriesRow {
    index: number;
    price: number;
    timestamp?: number;
}

function seriesRows({ data, timestamps }: StockPriceResult): SeriesRow[] {
    return data.map((price, index) => {
        const timestamp = timestamps?.[index];
        return timestamp === undefined ? { index, price } : { index, price, timestamp };
    });
}

const isoDate = (timestamp: number | undefined): string =>
    timestamp === undefined ? '' : new Date(timestamp).toISOString();

function toCsv(header: string[], rows: (string | number)[][]): string {
    return [header, ...rows].map((row) => row.join(',')).join('\n') + '\n';
}

/** Formats a price series; timestamps stay epoch milliseconds except in CSV. */
export function formatSeries(result: StockPriceResult, format: OutputFormat): string {
    const rows = seriesRows(result);
    if (format === 'json') return JSON.stringify(result) + '\n';
    if (format === 'ndjson') return rows.map((row) => JSON.stringify(row) + '\n').join('');
    const dated = result.timestamps !== undefined;
    return toCsv(
        dated ? ['index', 'date', 'price'] : ['index', 'price'],
        rows.map(({ index, price, timestamp }) =>
            dated ? [index, isoDate(timestamp), price] : [index, price]
        )
    );
}

/** Formats candles; timestamps stay epoch milliseconds except in CSV. */
export function formatCandles(candles: readonly Candle[], format: OutputFormat): string {
    if (format === 'json') return JSON.stringify({ candles }) + '\n';
    if (format === 'ndjson') return candles.map((candle) => JSON.stringify(candle) + '\n').join('');
    const dated = candles.some((candle) => candle.timestamp !== undefined);
    const values = ['open', 'high', 'low', 'close', 'volume'] as const;
    return toCsv(
        dated ? ['index', 'date', ...values] : ['index', ...values],
        candles.map((candle, index) => {
            const row = values.map((key) => candle[key]);
            return dated ? [index, isoDate(candle.timestamp), ...row] : [index, ...row];
        })
    );
}
