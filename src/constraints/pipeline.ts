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
 * The bounds in effect for these options: none when delisting is enabled (delisting
 * replaces the bounds) or when min and max are both 0 (unbounded).
 */
export function activeBounds(options: ResolvedOptions): PriceBounds | undefined {
    if (options.delisting || (options.min === 0 && options.max === 0)) return undefined;
    return { min: options.min, max: options.max };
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
