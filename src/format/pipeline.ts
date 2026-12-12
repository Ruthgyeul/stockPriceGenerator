import type { ResolvedOptions } from '../core/options';
import { activeBounds } from '../constraints/pipeline';
import { roundToDecimals } from './decimals';
import { applyStep } from './step';
import { applyTickSize } from './tickSize';

/** One output formatting step, applied after the constraints. */
export type PriceFormatter = (price: number) => number;

/** Builds the formatters for a set of options: decimal rounding, then the step or tick grid. */
export function buildFormatters(options: ResolvedOptions): PriceFormatter[] {
    const formatters: PriceFormatter[] = [(price) => roundToDecimals(price, options.decimals)];

    const { step, tickSize } = options;
    const bounds = activeBounds(options);
    if (tickSize) {
        formatters.push((price) => applyTickSize(price, tickSize, bounds));
    } else if (step !== undefined && step > 0) {
        formatters.push((price) => applyStep(price, step, bounds));
    }
    return formatters;
}

/** Runs a price through each formatter in order. */
export function applyFormatters(price: number, formatters: readonly PriceFormatter[]): number {
    return formatters.reduce((current, format) => format(current), price);
}
