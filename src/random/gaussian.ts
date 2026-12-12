import type { RandomSource } from './rng';

/**
 * Draws a standard normal variate with the Box-Muller transform:
 * z = sqrt(-2 ln u1) * cos(2 pi u2), consuming two uniform draws.
 */
export function standardNormal(random: RandomSource): number {
    const u1 = random.next();
    const u2 = random.next();
    return Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
}
