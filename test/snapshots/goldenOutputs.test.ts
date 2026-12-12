import { afterEach, describe, expect, test, vi } from 'vitest';
import { getContStockPrices, getStockPrices } from '../../src';
import type { Algorithm, StockPriceOptions } from '../../src';

// Golden outputs pin the exact seeded series. They must not change within a major
// version (see "Seed stability" in the README); a refactor that changes any of them
// changes user-visible output. Update them only for an intentional major change.

const ALGORITHMS: Algorithm[] = ['RandomWalk', 'GBM', 'OU', 'JumpDiffusion', 'GARCH'];
const SEEDS = [1, 42, 2024];

const SCENARIOS: Record<string, Partial<StockPriceOptions>> = {
    default: {},
    volatile: { volatility: 0.8, drift: -0.1 },
    bounded: { volatility: 1.5, min: 9500, max: 10500 },
    upperBoundOnly: { volatility: 1.5, max: 10200 },
    steppedInt: { step: 25, dataType: 'int' },
    fractionalStep: { startPrice: 100.123, step: 0.05 },
    delisting: { startPrice: 5, volatility: 3, drift: -60, delisting: true },
    modelParams: {
        longTermMean: 9000,
        reversionSpeed: 3,
        jumpIntensity: 40,
        jumpMean: -0.05,
        jumpVolatility: 0.2
    }
};

describe('golden seeded outputs', () => {
    afterEach(() => {
        vi.useRealTimers();
    });

    for (const algorithm of ALGORITHMS) {
        describe(algorithm, () => {
            for (const [name, scenario] of Object.entries(SCENARIOS)) {
                test(`${name} array series`, () => {
                    const series = SEEDS.map(
                        (seed) =>
                            getStockPrices({
                                startPrice: 10000,
                                length: 60,
                                ...scenario,
                                algorithm,
                                seed
                            }).data
                    );
                    expect(series).toMatchSnapshot();
                });
            }

            test('continuous ticks', () => {
                vi.useFakeTimers();
                const ticks: number[] = [];
                const generator = getContStockPrices({
                    startPrice: 10000,
                    volatility: 0.5,
                    min: 9000,
                    max: 11000,
                    algorithm,
                    seed: 7,
                    interval: 10,
                    onPrice: (price) => ticks.push(price)
                });

                generator.start();
                vi.advanceTimersByTime(10 * 30);
                generator.stop();

                expect(ticks).toMatchSnapshot();
            });
        });
    }
});
