import type { ModelState, PriceModel } from './types';
import { StockPriceOptionsError } from '../core/errors';

/** What a custom model receives besides the current price. */
export interface CustomModelContext {
    /** Length of the step in years. */
    dt: number;
    /** Annualized volatility from the options. */
    volatility: number;
    /** Annualized drift from the options. */
    drift: number;
    /** Uniform random number in [0, 1); seeded when `seed` is set. */
    random: () => number;
    /** Unit-variance shock: normal, or Student-t with the `innovations` option. */
    shock: () => number;
    /** Values the model wants to keep between steps; starts empty for each series. */
    state: ModelState;
}

/**
 * A model written by the caller: returns the next price from the current one. Draw
 * randomness only from `context.random` and `context.shock` so seeded series stay
 * reproducible; limits, bounds, delisting, and formatting are applied afterwards.
 */
export type CustomModel = (price: number, context: CustomModelContext) => number;

/** Wraps a custom model function so the engine can run it like a built-in model. */
export function createCustomModel(customModel: CustomModel): PriceModel {
    return {
        name: customModel.name || 'custom',
        parameters: [],
        step: (price, { volatility, drift }, { dt, random, shock, state }) => {
            const next = customModel(price, {
                dt,
                volatility,
                drift,
                random: () => random.next(),
                shock,
                state
            });
            if (typeof next !== 'number' || !Number.isFinite(next) || next < 0) {
                throw new StockPriceOptionsError(
                    'INVALID_VALUE',
                    'algorithm',
                    `custom model must return a non-negative finite number, got ${String(next)}`
                );
            }
            return next;
        }
    };
}
