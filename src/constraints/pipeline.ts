import type { ResolvedOptions } from '../core/options';
import type { RandomSource } from '../random/rng';
import { DEFAULTS } from '../core/defaults';
import { applyBounds } from './bounds';
import { applyDelisting } from './delisting';

/** Price bounds that are in effect. */
export interface PriceBounds {
    min: number;
    max: number;
}

/**
 * One rule applied to every price after the model step. Rules that need randomness
 * draw it from `random` so seeded series stay reproducible.
 */
export type PriceConstraint = (price: number, random: RandomSource) => number;

/**
 * The bounds in effect for these options. A bound of 0 means "not set": min alone is a
 * floor (max becomes Infinity), max alone is a ceiling, and both 0 means unbounded.
 * Delisting replaces the bounds, so none apply while it is enabled.
 */
export function activeBounds(options: ResolvedOptions): PriceBounds | undefined {
    const { delisting, min, max } = options;
    if (delisting || (min === 0 && max === 0)) return undefined;
    return { min, max: max === 0 ? Infinity : max };
}

/** Builds the constraints for a set of options, in the order they apply. */
export function buildConstraints(options: ResolvedOptions): PriceConstraint[] {
    if (options.delisting) {
        return [(price) => applyDelisting(price, DEFAULTS.delistingThreshold)];
    }

    const bounds = activeBounds(options);
    if (bounds) {
        return [(price, random) => applyBounds(price, bounds.min, bounds.max, random)];
    }
    return [];
}

/** Runs a price through each constraint in order. */
export function applyConstraints(
    price: number,
    constraints: readonly PriceConstraint[],
    random: RandomSource
): number {
    return constraints.reduce((current, constraint) => constraint(current, random), price);
}
