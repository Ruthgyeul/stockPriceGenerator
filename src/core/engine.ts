import type { ResolvedOptions } from './options';
import type { PriceModel } from '../models/types';
import { resolveModel } from '../models/registry';
import { createAuxiliaryRandom, createShapeRandom, createTickRandom } from '../random/rng';
import { createShockSource } from '../random/innovations';
import { activeBounds, applyConstraints, buildConstraints } from '../constraints/pipeline';
import type { PriceBounds, PriceConstraint } from '../constraints/pipeline';
import { clampToBand, createPriceLimit, intersectBounds } from '../constraints/priceLimit';
import { applyFormatters, buildFormatters } from '../format/pipeline';
import type { PriceFormatter } from '../format/pipeline';
import { createClock } from '../calendar/clock';
import { createEventSchedule } from '../events/events';

/** A generated price and, when `startDate` is set, when it happens. */
export interface PricePoint {
    price: number;
    timestamp: number | undefined;
    /** Whether a halt event kept the price unchanged. */
    halted: boolean;
}

/**
 * Turns resolved options into prices. Both public APIs drive the same engine, so the
 * array and the continuous generator always produce the same series for a seed.
 */
export interface PriceEngine {
    /** The first point of a series: the start price, constrained and formatted. */
    first(): PricePoint;
    /**
     * The point after `currentPrice`. `tick` is the 1-based index of the price being
     * generated and advances the seed. `period` is the calendar step the price belongs
     * to (its timestamp and trading day); it defaults to `tick` and differs only when
     * several ticks make up one period, as in a candle. Both must not decrease.
     */
    next(currentPrice: number, tick: number, period?: number): PricePoint;
    /** Applies min/max and output formatting to a price adjusted after generation. */
    format(price: number): number;
}

export function createPriceEngine(options: ResolvedOptions): PriceEngine {
    const model: PriceModel = resolveModel(options.algorithm);
    const constraints: PriceConstraint[] = buildConstraints(options);
    const formatters: PriceFormatter[] = buildFormatters(options);
    const fixedBounds = activeBounds(options);
    const clock = createClock(options);
    const limit =
        options.dailyPriceLimit === undefined
            ? undefined
            : createPriceLimit(options.dailyPriceLimit, options.decimals);
    const dt = 1 / options.stepsPerYear;
    const state = model.createState?.(options) ?? {};
    const events = createEventSchedule(options.events);

    // Order: price limit, then min/max and delisting, then output formatting.
    const finalize = (
        price: number,
        seed: number | undefined,
        band: PriceBounds | undefined
    ): number => {
        const limited = band ? clampToBand(price, band) : price;
        const constrained = applyConstraints(limited, constraints, createAuxiliaryRandom(seed));
        return applyFormatters(constrained, formatters, intersectBounds(fixedBounds, band));
    };

    return {
        first: () => {
            const price = finalize(options.startPrice, options.seed, undefined);
            limit?.start(price, clock.dayAt(0));
            return { price, timestamp: clock.timestampAt(0), halted: false };
        },

        next: (currentPrice, tick, period = tick) => {
            const tickSeed = options.seed !== undefined ? options.seed + tick : undefined;
            const band = limit?.bandAt(clock.dayAt(period), currentPrice);
            const timestamp = clock.timestampAt(period);
            const effect = events?.effectAt(period, timestamp);
            if (effect?.halted) return { price: currentPrice, timestamp, halted: true };

            const random = createTickRandom(tickSeed);
            const shock = createShockSource(
                options.innovations,
                options.degreesOfFreedom,
                random,
                () => createShapeRandom(options.seed, tick)
            );
            const raw =
                model.step(currentPrice, options, { dt, random, shock, state }) *
                (effect?.multiplier ?? 1);
            return { price: finalize(raw, tickSeed, band), timestamp, halted: false };
        },

        format: (price) => {
            const bounded = fixedBounds ? clampToBand(price, fixedBounds) : price;
            return applyFormatters(bounded, formatters, fixedBounds);
        }
    };
}
