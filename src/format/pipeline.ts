import type { ResolvedOptions } from '../core/options';
import type { PriceBounds } from '../constraints/pipeline';
import { roundToDecimals } from './decimals';
import { applyStep } from './step';
import { applyTickSize } from './tickSize';

/**
 * One output formatting step, applied after the constraints. `bounds` are the bounds
 * in effect for this price (min/max narrowed by any price limit), so grid rounding
 * never leaves them.
 */
export type PriceFormatter = (price: number, bounds: PriceBounds | undefined) => number;

/** Builds the formatters for a set of options: decimal rounding, then the step or tick grid. */
export function buildFormatters(options: ResolvedOptions): PriceFormatter[] {
    const formatters: PriceFormatter[] = [(price) => roundToDecimals(price, options.decimals)];

    const { step, tickSize } = options;
    if (tickSize) {
        formatters.push((price, bounds) => applyTickSize(price, tickSize, bounds));
    } else if (step !== undefined && step > 0) {
        formatters.push((price, bounds) => applyStep(price, step, bounds));
    }
    return formatters;
}

/** Runs a price through each formatter in order. */
export function applyFormatters(
    price: number,
    formatters: readonly PriceFormatter[],
    bounds: PriceBounds | undefined
): number {
    return formatters.reduce((current, format) => format(current, bounds), price);
}
