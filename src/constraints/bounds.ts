import type { RandomSource } from '../random/rng';
import { BOUNDS_PULLBACK_FRACTION } from '../core/constants';

// A price that lands outside [min, max] is pulled back by a random fraction of the
// range (instead of being snapped straight to the boundary) so a bounded walk doesn't
// flatline on min/max every time it overshoots, then hard-clamped as a final guarantee.
// With only a floor (max = Infinity) the floor itself is the reference distance.
// The pullback fraction comes from `random` so seeded series stay reproducible.
export function applyBounds(price: number, min: number, max: number, random: RandomSource): number {
    if (min === 0 && max === 0) {
        return price;
    }

    if (price >= min && price <= max) {
        return price;
    }

    const range = Number.isFinite(max) ? max - min : min;
    const pullback = random.next() * BOUNDS_PULLBACK_FRACTION * range;
    const adjusted = price < min ? price + pullback : price - pullback;

    return Math.min(Math.max(adjusted, min), max);
}
