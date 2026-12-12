import { describe, expect, it } from 'vitest';
import { getStockPrices, StockPriceOptionsError } from '../../src';
import type { Scenario } from '../../src';
import { applyScenario, SCENARIOS } from '../../src/scenarios/presets';

const base = { startPrice: 100, length: 366, decimals: 6 };

// Mean annual log return over many seeded years.
function meanLogReturn(scenario: Scenario, years = 200): number {
    let total = 0;
    for (let seed = 1; seed <= years; seed++) {
        const { price } = getStockPrices({ ...base, scenario, seed: seed * 1000 });
        total += Math.log(price / base.startPrice);
    }
    return total / years;
}

function realizedVolatility(scenario: Scenario): number {
    const { data } = getStockPrices({ ...base, scenario, seed: 42, length: 3000 });
    const returns = data.slice(1).map((p, i) => Math.log(p / (data[i] ?? p)));
    const mean = returns.reduce((s, r) => s + r, 0) / returns.length;
    const variance = returns.reduce((s, r) => s + (r - mean) ** 2, 0) / returns.length;
    return Math.sqrt(variance * 365);
}

describe('scenario presets', () => {
    it('makes bull markets rise and bear markets fall', () => {
        expect(meanLogReturn('bull')).toBeGreaterThan(0.15);
        expect(meanLogReturn('bear')).toBeLessThan(-0.15);
    });

    it('keeps sideways markets near the start price', () => {
        const { data } = getStockPrices({ ...base, scenario: 'sideways', seed: 3, length: 2000 });
        const mean = data.reduce((s, p) => s + p, 0) / data.length;
        expect(mean).toBeGreaterThan(95);
        expect(mean).toBeLessThan(105);
    });

    it('makes crashes fall harder than bear markets', () => {
        expect(meanLogReturn('crash')).toBeLessThan(meanLogReturn('bear'));
    });

    it('makes volatile markets swing the most', () => {
        expect(realizedVolatility('volatile')).toBeGreaterThan(2 * realizedVolatility('bull'));
    });

    it('lets explicit options override the preset', () => {
        const withOverride = getStockPrices({ ...base, scenario: 'bull', seed: 1, drift: -0.3 });
        const bear = getStockPrices({
            ...base,
            seed: 1,
            algorithm: 'GBM',
            drift: -0.3,
            volatility: SCENARIOS.bull.volatility
        });
        expect(withOverride.data).toEqual(bear.data);
    });

    it('ignores undefined values when merging', () => {
        expect(applyScenario({ startPrice: 1, scenario: 'bear', drift: undefined }).drift).toBe(
            -0.3
        );
    });

    it('rejects unknown scenarios', () => {
        expect(() =>
            getStockPrices({ startPrice: 100, scenario: 'moon' as unknown as Scenario })
        ).toThrow(StockPriceOptionsError);
    });
});
