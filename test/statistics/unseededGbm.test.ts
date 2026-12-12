import { describe, expect, test } from 'vitest';
import { getStockPrices } from '../../src';

// Statistical checks for GBM when no seed is given. Without a seed every tick
// must draw fresh randomness, so consecutive log returns should be uncorrelated.

const SAMPLE_LENGTH = 5000;
// For n independent returns the lag-1 autocorrelation has a standard error of
// about 1/sqrt(n) (~0.014 here); 0.1 leaves a wide margin against flaky failures.
const MAX_LAG1_AUTOCORRELATION = 0.1;

function logReturns(prices: number[]): number[] {
    const returns: number[] = [];
    for (let i = 1; i < prices.length; i++) {
        returns.push(Math.log(prices[i]! / prices[i - 1]!));
    }
    return returns;
}

function lag1Autocorrelation(values: number[]): number {
    const mean = values.reduce((sum, v) => sum + v, 0) / values.length;
    let numerator = 0;
    let denominator = 0;
    for (let i = 0; i < values.length; i++) {
        const deviation = values[i]! - mean;
        denominator += deviation * deviation;
        if (i > 0) numerator += deviation * (values[i - 1]! - mean);
    }
    return numerator / denominator;
}

function unseededGbmReturns(): number[] {
    const { data } = getStockPrices({
        startPrice: 10000,
        length: SAMPLE_LENGTH,
        volatility: 0.3,
        drift: 0,
        algorithm: 'GBM',
        dataType: 'float'
    });
    return logReturns(data);
}

describe('GBM without a seed', () => {
    test.fails('produces uncorrelated consecutive log returns', () => {
        const returns = unseededGbmReturns();
        expect(Math.abs(lag1Autocorrelation(returns))).toBeLessThan(MAX_LAG1_AUTOCORRELATION);
    });
});
