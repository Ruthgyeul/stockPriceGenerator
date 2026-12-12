export function seededRandom(seed?: number): number {
    if (seed === undefined) {
        return Math.random();
    }

    // 64-bit SplitMix64 algorithm
    let state = BigInt(seed);
    state += 0x9e3779b97f4a7c15n;
    let z = state;
    z = (z ^ (z >> 30n)) * 0xbf58476d1ce4e5b9n;
    z = (z ^ (z >> 27n)) * 0x94d049bb133111ebn;
    z = z ^ (z >> 31n);

    return Number(z & 0xffffffffffffffffn) / Number(0xffffffffffffffffn);
}

// Draws that are not part of a model's own step (such as the min/max pullback) use a
// seed shifted by this offset, keeping them clear of the per-tick seeds the models
// consume (seed + tick, seed + tick + 1, ...).
const AUXILIARY_SEED_OFFSET = 2 ** 32;

/**
 * Returns a random source for auxiliary draws at the given tick seed.
 * Without a seed it falls back to Math.random, like {@link seededRandom}.
 */
export function auxiliaryRandom(seed?: number): () => number {
    return () => seededRandom(seed === undefined ? undefined : seed + AUXILIARY_SEED_OFFSET);
}
