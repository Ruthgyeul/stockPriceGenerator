import { seededRandom } from './seed';

/** A source of uniform random numbers in [0, 1). */
export interface RandomSource {
    next(): number;
}

/** Unseeded source backed by Math.random. */
export const mathRandom: RandomSource = { next: () => Math.random() };

/**
 * Random source for one tick. With a seed, the n-th draw hashes `seed + n`, so a tick
 * seeded with `seed + tick` reads `seed + tick`, `seed + tick + 1`, ... in order.
 * Without a seed it falls back to Math.random.
 */
export function createTickRandom(seed: number | undefined): RandomSource {
    if (seed === undefined) return mathRandom;

    let offset = 0;
    return { next: () => seededRandom(seed + offset++) };
}

// Draws that are not part of a model's own step (such as the min/max pullback) use a
// seed shifted by this offset, keeping them clear of the per-tick seeds the models
// consume (seed + tick, seed + tick + 1, ...).
const AUXILIARY_SEED_OFFSET = 2 ** 32;

/**
 * Random source for auxiliary draws at the given tick seed.
 * Without a seed it falls back to Math.random.
 */
export function createAuxiliaryRandom(seed: number | undefined): RandomSource {
    if (seed === undefined) return mathRandom;
    return { next: () => seededRandom(seed + AUXILIARY_SEED_OFFSET) };
}
