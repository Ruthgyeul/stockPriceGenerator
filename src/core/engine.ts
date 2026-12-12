import type { ResolvedOptions } from './options';
import type { PriceModel } from '../models/types';
import { getModel } from '../models/registry';
import { createAuxiliaryRandom, createTickRandom } from '../random/rng';
import { applyConstraints, buildConstraints } from '../constraints/pipeline';
import type { PriceConstraint } from '../constraints/pipeline';
import { applyFormatters, buildFormatters } from '../format/pipeline';
import type { PriceFormatter } from '../format/pipeline';
import { STEP_IN_YEARS } from './constants';
import { StockPriceOptionsError } from './errors';

/**
 * Turns resolved options into prices. Both public APIs drive the same engine, so the
 * array and the continuous generator always produce the same series for a seed.
 */
export interface PriceEngine {
    /** The first price of a series: the start price, constrained and formatted. */
    startPrice(): number;
    /**
     * The price after `currentPrice`. `tick` is the 1-based index of the price being
     * generated and advances the seed.
     */
    nextPrice(currentPrice: number, tick: number): number;
}

export function createPriceEngine(options: ResolvedOptions): PriceEngine {
    const model: PriceModel = getModel(options.algorithm);
    const constraints: PriceConstraint[] = buildConstraints(options);
    const formatters: PriceFormatter[] = buildFormatters(options);

    const finalize = (price: number, seed: number | undefined): number =>
        applyFormatters(
            applyConstraints(price, constraints, createAuxiliaryRandom(seed)),
            formatters
        );

    return {
        startPrice: () => finalize(options.startPrice, options.seed),

        nextPrice: (currentPrice, tick) => {
            if (options.volatility < 0) {
                throw new StockPriceOptionsError(
                    'OUT_OF_RANGE',
                    'volatility',
                    'Volatility must be a non-negative number'
                );
            }

            const tickSeed = options.seed !== undefined ? options.seed + tick : undefined;
            const raw = model.step(currentPrice, options, {
                dt: STEP_IN_YEARS,
                random: createTickRandom(tickSeed)
            });
            return finalize(raw, tickSeed);
        }
    };
}
