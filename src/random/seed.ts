// SplitMix64 hash of a seed into a uniform number in [0, 1]. Each draw is derived
// from its own seed value; see ./rng.ts for how draws are sequenced.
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
