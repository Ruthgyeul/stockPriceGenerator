import type { RandomSource } from './rng';
import { standardNormal } from './gaussian';

/** Distribution of a model's random shocks. */
export type Innovations = 'normal' | 'studentT';

export const INNOVATIONS: readonly Innovations[] = ['normal', 'studentT'];

/** Draws one unit-variance shock. */
export type ShockSource = () => number;

/**
 * Gamma(shape, 1) by Marsaglia and Tsang (2000). For shape below 1 it uses the boost
 * Gamma(a) = Gamma(a + 1) * U^(1/a).
 */
export function gammaSample(shape: number, random: RandomSource): number {
    if (shape < 1) {
        return gammaSample(shape + 1, random) * random.next() ** (1 / shape);
    }
    const d = shape - 1 / 3;
    const c = 1 / Math.sqrt(9 * d);
    for (;;) {
        const x = standardNormal(random);
        const v = (1 + c * x) ** 3;
        if (v <= 0) continue;
        const u = random.next();
        if (Math.log(u) < 0.5 * x * x + d - d * v + d * Math.log(v)) return d * v;
    }
}

/**
 * Student-t shock with `degreesOfFreedom` (above 2), scaled to unit variance:
 * t = Z / sqrt(V / nu) * sqrt((nu - 2) / nu), V ~ chi-square(nu) = 2 Gamma(nu / 2).
 * Z comes from `random`, like a normal shock, and V from `shape`, its own stream.
 */
export function studentTShock(
    degreesOfFreedom: number,
    random: RandomSource,
    shape: RandomSource
): number {
    const z = standardNormal(random);
    const chiSquare = 2 * gammaSample(degreesOfFreedom / 2, shape);
    return (
        (z / Math.sqrt(chiSquare / degreesOfFreedom)) *
        Math.sqrt((degreesOfFreedom - 2) / degreesOfFreedom)
    );
}

/**
 * Creates the shock source of one step. Normal shocks read `random` exactly as the
 * models always have, so seeded series without `innovations` keep their output.
 */
export function createShockSource(
    innovations: Innovations,
    degreesOfFreedom: number,
    random: RandomSource,
    shape: () => RandomSource
): ShockSource {
    if (innovations === 'normal') return () => standardNormal(random);
    return () => studentTShock(degreesOfFreedom, random, shape());
}
