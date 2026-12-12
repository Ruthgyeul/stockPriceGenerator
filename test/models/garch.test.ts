import { describe, expect, it } from 'vitest';
import { getStockPrices, StockPriceOptionsError } from '../../src';
import { MODELS } from '../../src/models/registry';
import { logReturns, simulatePath } from '../statistics/helpers';

// Lag-1 autocorrelation of squared returns: the signature of volatility clustering.
function squaredReturnAutocorrelation(returns: number[]): number {
    const squares = returns.map((r) => r * r);
    const mean = squares.reduce((s, v) => s + v, 0) / squares.length;
    let numerator = 0;
    let denominator = 0;
    squares.forEach((v, i) => {
        denominator += (v - mean) ** 2;
        const next = squares[i + 1];
        if (next !== undefined) numerator += (v - mean) * (next - mean);
    });
    return numerator / denominator;
}

const annualVolatility = (returns: number[]) =>
    Math.sqrt((returns.reduce((s, r) => s + r * r, 0) / returns.length) * 365);

describe('GARCH model', () => {
    const steps = 50_000;

    it('clusters volatility where GBM does not', () => {
        const garch = logReturns(simulatePath(MODELS.GARCH, { drift: 0 }, { steps }));
        const gbm = logReturns(simulatePath(MODELS.GBM, { drift: 0 }, { steps }));
        // With alpha 0.1 and beta 0.85 the theoretical lag-1 value is about 0.13; for
        // GBM it is 0 with a standard error near 1 / sqrt(steps) = 0.0045.
        expect(squaredReturnAutocorrelation(garch)).toBeGreaterThan(0.08);
        expect(Math.abs(squaredReturnAutocorrelation(gbm))).toBeLessThan(0.02);
    });

    it('averages to the volatility option over the long run', () => {
        const returns = logReturns(simulatePath(MODELS.GARCH, { drift: 0 }, { steps }));
        // Clustering makes the sample variance noisier than for GBM, so allow 10%.
        expect(annualVolatility(returns) / 0.3).toBeGreaterThan(0.9);
        expect(annualVolatility(returns) / 0.3).toBeLessThan(1.1);
    });

    it('carries its variance across steps of a series', () => {
        const options = { startPrice: 100, length: 300, seed: 4, algorithm: 'GARCH' as const };
        expect(getStockPrices(options).data).toEqual(getStockPrices(options).data);
        expect(getStockPrices({ ...options, garchAlpha: 0.2, garchBeta: 0.7 }).data).not.toEqual(
            getStockPrices(options).data
        );
    });

    it('behaves like GBM when alpha and beta are 0', () => {
        const base = { startPrice: 100, length: 100, seed: 9 };
        expect(
            getStockPrices({ ...base, algorithm: 'GARCH', garchAlpha: 0, garchBeta: 0 }).data
        ).toEqual(getStockPrices({ ...base, algorithm: 'GBM' }).data);
    });

    it.each([
        [{ garchAlpha: -0.1 }, 'garchAlpha'],
        [{ garchBeta: 1.2 }, 'garchBeta'],
        [{ garchAlpha: 0.3, garchBeta: 0.7 }, 'garchBeta']
    ])('rejects %o', (extra, option) => {
        const call = () => getStockPrices({ startPrice: 100, algorithm: 'GARCH', ...extra });
        expect(call).toThrow(StockPriceOptionsError);
        expect(call).toThrow(expect.objectContaining({ option }) as Error);
    });

    it('skips the stationarity check for models that ignore the coefficients', () => {
        expect(() =>
            getStockPrices({ startPrice: 100, length: 5, algorithm: 'GBM', garchAlpha: 0.5 })
        ).not.toThrow();
        expect(() =>
            getStockPrices({ startPrice: 100, length: 5, scenario: 'bull', garchAlpha: 0.5 })
        ).not.toThrow();
    });
});
