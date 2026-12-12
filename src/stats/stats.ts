import { DAYS_PER_YEAR } from '../core/constants';

/** The largest peak-to-trough fall of a series. */
export interface MaxDrawdown {
    /** Fall from the peak as a fraction of it: 0.25 means the price lost 25%. */
    drawdown: number;
    /** Index of the peak the fall started from. */
    peakIndex: number;
    /** Index of the lowest price after that peak. */
    troughIndex: number;
}

function assertPositivePrices(prices: readonly number[], name: string): void {
    prices.forEach((price, index) => {
        if (!Number.isFinite(price) || price <= 0) {
            throw new RangeError(
                `${name} needs positive finite prices, got ${String(price)} at index ${String(index)}`
            );
        }
    });
}

/** Pairs each price with the one before it: `[previous, current]` from index 1. */
function consecutivePairs(prices: readonly number[]): [number, number][] {
    const pairs: [number, number][] = [];
    for (let index = 1; index < prices.length; index++) {
        pairs.push([prices[index - 1] as number, prices[index] as number]);
    }
    return pairs;
}

/**
 * Simple returns `p[i] / p[i-1] - 1`, one fewer than the prices.
 * @throws RangeError when a price is not positive and finite.
 * @example simpleReturns([100, 110, 99]) // [0.1, -0.1]
 */
export function simpleReturns(prices: readonly number[]): number[] {
    assertPositivePrices(prices, 'simpleReturns');
    return consecutivePairs(prices).map(([previous, current]) => current / previous - 1);
}

/**
 * Log returns `ln(p[i] / p[i-1])`, one fewer than the prices. They add up over time,
 * which makes them the usual input for volatility estimates.
 * @throws RangeError when a price is not positive and finite.
 */
export function logReturns(prices: readonly number[]): number[] {
    assertPositivePrices(prices, 'logReturns');
    return consecutivePairs(prices).map(([previous, current]) => Math.log(current / previous));
}

/**
 * Annualized realized volatility: the sample standard deviation of log returns times
 * `sqrt(stepsPerYear)`. Pass the same `stepsPerYear` the series was generated with
 * to compare the result with the `volatility` option.
 * @param stepsPerYear - Price steps in a year. @defaultValue 365
 * @throws RangeError with fewer than three prices or a non-positive price.
 */
export function realizedVolatility(
    prices: readonly number[],
    stepsPerYear: number = DAYS_PER_YEAR
): number {
    if (!Number.isFinite(stepsPerYear) || stepsPerYear <= 0) {
        throw new RangeError(
            `realizedVolatility needs a positive stepsPerYear, got ${String(stepsPerYear)}`
        );
    }
    const returns = logReturns(prices);
    if (returns.length < 2) {
        throw new RangeError('realizedVolatility needs at least three prices');
    }
    const mean = returns.reduce((sum, value) => sum + value, 0) / returns.length;
    const variance =
        returns.reduce((sum, value) => sum + (value - mean) ** 2, 0) / (returns.length - 1);
    return Math.sqrt(variance * stepsPerYear);
}

/**
 * The largest fall from a running peak to a later low. A delisted series that ends
 * at 0 has a drawdown of 1. A series that never falls returns 0 at index 0.
 * @throws RangeError for an empty series or a negative or non-finite price.
 */
export function maxDrawdown(prices: readonly number[]): MaxDrawdown {
    if (prices.length === 0) {
        throw new RangeError('maxDrawdown needs at least one price');
    }
    const worst: MaxDrawdown = { drawdown: 0, peakIndex: 0, troughIndex: 0 };
    let peakIndex = 0;
    prices.forEach((price, index) => {
        if (!Number.isFinite(price) || price < 0) {
            throw new RangeError(
                `maxDrawdown needs non-negative finite prices, got ${String(price)} at index ${String(index)}`
            );
        }
        const peak = prices[peakIndex] as number;
        if (price > peak) {
            peakIndex = index;
            return;
        }
        const drawdown = peak > 0 ? (peak - price) / peak : 0;
        if (drawdown > worst.drawdown) {
            Object.assign(worst, { drawdown, peakIndex, troughIndex: index });
        }
    });
    return worst;
}
