import { describe, expect, test } from 'vitest';
import { createAuxiliaryRandom, createTickRandom } from '../../src/random/rng';
import { seededRandom } from '../../src/random/seed';
import { standardNormal } from '../../src/random/gaussian';

describe('createTickRandom', () => {
    test('reads consecutive seeds in order', () => {
        const random = createTickRandom(100);
        expect([random.next(), random.next(), random.next()]).toEqual([
            seededRandom(100),
            seededRandom(101),
            seededRandom(102)
        ]);
    });

    test('falls back to Math.random without a seed', () => {
        const random = createTickRandom(undefined);
        const values = new Set(Array.from({ length: 5 }, () => random.next()));
        expect(values.size).toBeGreaterThan(1);
    });
});

describe('createAuxiliaryRandom', () => {
    test('draws from a seed far away from the tick seeds', () => {
        expect(createAuxiliaryRandom(5).next()).toBe(seededRandom(5 + 2 ** 32));
    });
});

describe('standardNormal', () => {
    test('applies the Box-Muller transform to two draws', () => {
        const draws = [0.5, 0.25];
        const z = standardNormal({ next: () => draws.shift()! });
        expect(z).toBeCloseTo(Math.sqrt(-2 * Math.log(0.5)) * Math.cos(Math.PI / 2), 12);
    });
});
