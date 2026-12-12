import type { TickSize } from '../types/options';
import type { PriceBounds } from '../constraints/pipeline';
import { StockPriceOptionsError } from '../core/errors';
import { applyStep } from './step';
import { KRX_TICK_SIZES } from './presets/krx';

/** Tick sizes that change with the price, as ascending price tiers. */
export interface TickSizeTable {
    /** Each tier applies to prices below `below`, checked in order. */
    tiers: readonly { below: number; tick: number }[];
    /** Tick for prices at or above the last tier. */
    top: number;
}

/** Returns the tick size that applies at a price. */
export type TickSizeFunction = (price: number) => number;

/** Exchange presets accepted by the `tickSize` option. */
export const TICK_SIZE_PRESETS = {
    KRX: KRX_TICK_SIZES
} as const satisfies Record<string, TickSizeTable>;

export type TickSizePreset = keyof typeof TICK_SIZE_PRESETS;

export const TICK_SIZE_PRESET_NAMES = Object.keys(TICK_SIZE_PRESETS) as TickSizePreset[];

export function isTickSizePreset(value: unknown): value is TickSizePreset {
    return typeof value === 'string' && Object.hasOwn(TICK_SIZE_PRESETS, value);
}

export function tickFromTable(table: TickSizeTable): TickSizeFunction {
    return (price) => table.tiers.find((tier) => price < tier.below)?.tick ?? table.top;
}

/** Turns any accepted `tickSize` value into a function of price. */
export function toTickSizeFunction(tickSize: TickSize): TickSizeFunction {
    if (typeof tickSize === 'number') return () => tickSize;
    if (typeof tickSize === 'function') return tickSize;
    return tickFromTable(TICK_SIZE_PRESETS[tickSize]);
}

/**
 * Rounds a price to the tick grid that applies at that price, kept inside `bounds`
 * like `applyStep`. A custom function must return a positive tick.
 */
export function applyTickSize(
    price: number,
    tickOf: TickSizeFunction,
    bounds?: PriceBounds
): number {
    const tick = tickOf(price);
    if (!(typeof tick === 'number' && Number.isFinite(tick) && tick > 0)) {
        throw new StockPriceOptionsError(
            'INVALID_VALUE',
            'tickSize',
            `tickSize must return a positive number, got ${String(tick)} for price ${price}`
        );
    }
    return applyStep(price, tick, bounds);
}
