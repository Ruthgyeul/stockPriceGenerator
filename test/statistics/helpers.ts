import type { RandomSource } from '../../src/random/rng';
import type { ModelParams, PriceModel } from '../../src/models/types';
import { DAYS_PER_YEAR } from '../../src/core/constants';
import { standardNormal } from '../../src/random/gaussian';

// Independent, deterministic uniform source (mulberry32) for testing model formulas.
// It deliberately does not use the package's seeding so the tests measure the models
// themselves rather than the per-tick seed scheme.
export function createTestRandom(seed: number): RandomSource {
    let state = seed >>> 0;
    return {
        next: () => {
            state = (state + 0x6d2b79f5) >>> 0;
            let t = state;
            t = Math.imul(t ^ (t >>> 15), t | 1);
            t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
            // Map to (0, 1): a zero draw would make Box-Muller take log(0).
            return (((t ^ (t >>> 14)) >>> 0) + 0.5) / 4294967296;
        }
    };
}

export const BASE_PARAMS: ModelParams = {
    volatility: 0.3,
    drift: 0.05,
    longTermMean: 100,
    reversionSpeed: 0.15,
    jumpIntensity: 1,
    jumpMean: 0,
    jumpVolatility: 0.1,
    garchAlpha: 0.1,
    garchBeta: 0.85
};

/** Simulates `steps` raw model steps (no constraints or rounding) from `startPrice`. */
export function simulatePath(
    model: PriceModel,
    params: Partial<ModelParams>,
    { startPrice = 100, steps = 20_000, seed = 1 } = {}
): number[] {
    const random = createTestRandom(seed);
    const fullParams = { ...BASE_PARAMS, ...params };
    const path = [startPrice];
    const state = model.createState?.(fullParams) ?? {};
    const shock = () => standardNormal(random);
    for (let i = 0; i < steps; i++) {
        path.push(
            model.step(path[i]!, fullParams, { dt: 1 / DAYS_PER_YEAR, random, shock, state })
        );
    }
    return path;
}

export function logReturns(path: readonly number[]): number[] {
    return path.slice(1).map((price, i) => Math.log(price / path[i]!));
}

export function mean(values: readonly number[]): number {
    return values.reduce((sum, v) => sum + v, 0) / values.length;
}

export function standardDeviation(values: readonly number[]): number {
    const m = mean(values);
    return Math.sqrt(values.reduce((sum, v) => sum + (v - m) ** 2, 0) / (values.length - 1));
}
