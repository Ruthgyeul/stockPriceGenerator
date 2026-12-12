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

// Volume draws use their own range of seeds, past the auxiliary ones, so adding
// volume never changes the prices of a seeded series.
const VOLUME_SEED_OFFSET = 2 * AUXILIARY_SEED_OFFSET;
const DRAWS_PER_VOLUME = 2;

/** Random source for the volume of one candle. Without a seed it uses Math.random. */
export function createVolumeRandom(seed: number | undefined, candle: number): RandomSource {
    if (seed === undefined) return mathRandom;
    return createTickRandom(seed + VOLUME_SEED_OFFSET + candle * DRAWS_PER_VOLUME);
}

// Shape draws (such as the chi-square part of a Student-t shock) take a variable
// number of uniforms, so each tick gets its own block of seeds that no other tick
// reads. 256 draws cover far more rejection rounds than the samplers ever need.
const SHAPE_SEED_OFFSET = 3 * AUXILIARY_SEED_OFFSET;
const SHAPE_DRAWS_PER_TICK = 256;

/** Random source for the shape draws of one tick. Without a seed it uses Math.random. */
export function createShapeRandom(seed: number | undefined, tick: number): RandomSource {
    if (seed === undefined) return mathRandom;
    return createTickRandom(seed + SHAPE_SEED_OFFSET + tick * SHAPE_DRAWS_PER_TICK);
}

/**
 * Random source for auxiliary draws at the given tick seed.
 * Without a seed it falls back to Math.random.
 */
export function createAuxiliaryRandom(seed: number | undefined): RandomSource {
    if (seed === undefined) return mathRandom;
    return { next: () => seededRandom(seed + AUXILIARY_SEED_OFFSET) };
}
