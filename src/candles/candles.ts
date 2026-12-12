import type { Candle, CandleOptions, CandleResult } from '../types/candle';
import { resolveOptions } from '../core/options';
import { checkNumber, validateOptions } from '../core/validate';
import { createPriceEngine } from '../core/engine';
import { DEFAULTS } from '../core/defaults';
import { StockPriceOptionsError } from '../core/errors';
import { MAX_LENGTH } from '../core/constants';
import { createVolumeRandom } from '../random/rng';
import { generateVolume } from './volume';
import { pinEndPrice } from '../scenarios/endPrice';

/** Largest `subSteps` accepted. */
export const MAX_SUB_STEPS = 1000;

function validateCandleOptions(options: CandleOptions): void {
    checkNumber(options, 'subSteps', {
        min: 1,
        max: MAX_SUB_STEPS,
        integer: true,
        expected: `an integer from 1 to ${MAX_SUB_STEPS}`
    });
    checkNumber(options, 'baseVolume', { min: 0, expected: 'a non-negative number' });
    checkNumber(options, 'volumeVolatility', { min: 0, expected: 'a non-negative number' });

    const { subSteps = DEFAULTS.subSteps, length = DEFAULTS.length } = options;
    if (length * subSteps > MAX_LENGTH) {
        throw new StockPriceOptionsError(
            'OUT_OF_RANGE',
            'length',
            `length * subSteps must be no greater than ${MAX_LENGTH.toLocaleString('en-US')}`
        );
    }
}

/**
 * Generates OHLC candles. Each candle simulates `subSteps` prices with the same engine
 * as {@link getStockPrices} (so models, bounds, ticks, and limits all apply), with
 * each step `1 / subSteps` of the timeframe. Each candle opens at the previous close.
 * Volume uses its own random stream, so it never changes the prices of a seed.
 *
 * @param options - Candle options; `length` is the number of candles.
 * @throws StockPriceOptionsError when an option is invalid.
 *
 * @example
 * ```ts
 * const { candles } = getCandles({ startPrice: 70000, length: 60, seed: 1, tickSize: 'KRX' });
 * ```
 */
export function getCandles(options: CandleOptions): CandleResult {
    validateOptions(options);
    validateCandleOptions(options);

    const resolved = resolveOptions(options);
    const subSteps = options.subSteps ?? DEFAULTS.subSteps;
    const engine = createPriceEngine({
        ...resolved,
        stepsPerYear: resolved.stepsPerYear * subSteps
    });

    const volumeParams = {
        baseVolume: options.baseVolume ?? DEFAULTS.baseVolume,
        volumeVolatility: options.volumeVolatility ?? DEFAULTS.volumeVolatility
    };
    const expectedMove = resolved.volatility * Math.sqrt(1 / resolved.stepsPerYear);

    // Simulate the whole path first so endPrice can bend it before it is cut into
    // candles: path[k * subSteps] opens candle k and path[(k + 1) * subSteps] closes it.
    const start = engine.first();
    let path: number[] = [start.price];
    const timestamps: (number | undefined)[] = [start.timestamp];
    const haltedPeriods = new Set<number>();
    let tick = 0;
    for (let period = 0; period < resolved.length; period++) {
        for (let step = 0; step < subSteps; step++) {
            tick += 1;
            const point = engine.next(path[tick - 1] ?? start.price, tick, period);
            path.push(point.price);
            if (point.halted && step === 0) haltedPeriods.add(period);
            if (step === 0 && period > 0) timestamps.push(point.timestamp);
        }
    }
    if (resolved.endPrice !== undefined) {
        path = pinEndPrice(path, resolved.endPrice).map((price) => engine.format(price));
    }

    const candles: Candle[] = [];
    for (let period = 0; period < resolved.length; period++) {
        const prices = path.slice(period * subSteps, (period + 1) * subSteps + 1);
        const open = prices[0] ?? 0;
        const close = prices[prices.length - 1] ?? open;
        // A halted candle does not trade.
        const volume = haltedPeriods.has(period)
            ? 0
            : generateVolume(
                  { open, close, expectedMove },
                  volumeParams,
                  createVolumeRandom(resolved.seed, period)
              );
        const candle: Candle = {
            open,
            high: Math.max(...prices),
            low: Math.min(...prices),
            close,
            volume
        };
        const timestamp = timestamps[period];
        if (timestamp !== undefined) candle.timestamp = timestamp;
        candles.push(candle);
    }

    return { candles };
}
