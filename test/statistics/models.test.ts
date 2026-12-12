import { describe, expect, test } from 'vitest';
import { MODELS } from '../../src/models/registry';
import { DAYS_PER_YEAR } from '../../src/core/constants';
import { createTestRandom, logReturns, mean, simulatePath, standardDeviation } from './helpers';

// Statistical regression tests for the model formulas. Each check compares a large
// deterministic sample against the theoretical value. Tolerances are about five
// standard errors so they hold for any reasonable sample while still catching a
// wrong formula (a missing sqrt(dt), a sign error, a wrong scale).

const dt = 1 / DAYS_PER_YEAR;
const STEPS = 20_000;

describe('GBM', () => {
    const volatility = 0.3;
    const drift = 5; // large enough for the mean to stand out of the sampling noise
    const returns = logReturns(simulatePath(MODELS.GBM, { volatility, drift }, { steps: STEPS }));
    const stepSd = volatility * Math.sqrt(dt);

    test('log returns have standard deviation volatility * sqrt(dt)', () => {
        // Standard error of a sample SD is about sd / sqrt(2n): ~0.5% here.
        expect(Math.abs(standardDeviation(returns) / stepSd - 1)).toBeLessThan(0.025);
    });

    test('log returns have mean (drift - volatility^2 / 2) * dt', () => {
        const expected = (drift - volatility ** 2 / 2) * dt;
        const standardError = stepSd / Math.sqrt(STEPS);
        expect(Math.abs(mean(returns) - expected)).toBeLessThan(5 * standardError);
    });
});

describe('RandomWalk', () => {
    test('has a realized volatility of volatility / sqrt(3) (uniform shocks)', () => {
        const volatility = 0.3;
        const returns = logReturns(
            simulatePath(MODELS.RandomWalk, { volatility }, { steps: STEPS })
        );
        const expected = (volatility / Math.sqrt(3)) * Math.sqrt(dt);
        expect(Math.abs(standardDeviation(returns) / expected - 1)).toBeLessThan(0.025);
    });
});

describe('OU', () => {
    const volatility = 0.3;
    const reversionSpeed = 50;
    const longTermMean = 100;
    // Discrete form: X(t+1) = X(t) + k (ln m - X(t)) dt + s sqrt(dt) Z, an AR(1) process
    // with coefficient phi = 1 - k dt and stationary variance s^2 dt / (1 - phi^2).
    const phi = 1 - reversionSpeed * dt;
    const stationarySd = Math.sqrt((volatility ** 2 * dt) / (1 - phi ** 2));

    test('reverts to longTermMean from a distant start', () => {
        const path = simulatePath(
            MODELS.OU,
            { volatility, reversionSpeed, longTermMean },
            { startPrice: 1000, steps: STEPS }
        );
        // After ~20 half-lives the start no longer matters.
        const logPrices = path.slice(2000).map(Math.log);
        const effectiveSamples = (logPrices.length * (1 - phi)) / (1 + phi);
        expect(Math.abs(mean(logPrices) - Math.log(longTermMean))).toBeLessThan(
            (5 * stationarySd) / Math.sqrt(effectiveSamples)
        );
    });

    test('has the stationary spread of its AR(1) form', () => {
        const path = simulatePath(
            MODELS.OU,
            { volatility, reversionSpeed, longTermMean },
            { steps: STEPS * 2 }
        );
        const logPrices = path.slice(2000).map(Math.log);
        expect(Math.abs(standardDeviation(logPrices) / stationarySd - 1)).toBeLessThan(0.1);
    });
});

describe('JumpDiffusion', () => {
    // With zero volatility and drift the diffusion factor is exactly 1, so every
    // non-zero return is a jump.
    const jumpIntensity = 36.5; // probability 0.1 per daily step
    const jumpMean = -0.05;
    const jumpVolatility = 0.2;
    const returns = logReturns(
        simulatePath(
            MODELS.JumpDiffusion,
            { volatility: 0, drift: 0, jumpIntensity, jumpMean, jumpVolatility },
            { steps: STEPS }
        )
    );
    const jumps = returns.filter((r) => r !== 0);

    test('jumps with probability jumpIntensity * dt per step', () => {
        const p = jumpIntensity * dt;
        const standardError = Math.sqrt(STEPS * p * (1 - p));
        expect(Math.abs(jumps.length - STEPS * p)).toBeLessThan(5 * standardError);
    });

    test('draws log jump sizes with mean jumpMean and sd jumpVolatility', () => {
        expect(Math.abs(mean(jumps) - jumpMean)).toBeLessThan(
            (5 * jumpVolatility) / Math.sqrt(jumps.length)
        );
        expect(Math.abs(standardDeviation(jumps) / jumpVolatility - 1)).toBeLessThan(0.1);
    });
});

describe('test random source', () => {
    test('is uniform on (0, 1)', () => {
        const random = createTestRandom(3);
        const draws = Array.from({ length: 20_000 }, () => random.next());
        expect(Math.min(...draws)).toBeGreaterThan(0);
        expect(Math.max(...draws)).toBeLessThan(1);
        expect(Math.abs(mean(draws) - 0.5)).toBeLessThan(0.01);
    });
});
