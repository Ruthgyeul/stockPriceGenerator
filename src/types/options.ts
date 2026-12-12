import type { Algorithm } from '../models/registry';
import type { Timeframe } from '../calendar/timeframe';
import type { TickSizeFunction, TickSizePreset } from '../format/tickSize';
import type { PriceTick } from './tick';
import type { Scenario } from '../scenarios/presets';
import type { Innovations } from '../random/innovations';
import type { CustomModel, CustomModelContext } from '../models/custom';
import type { HaltEvent, PriceEvent, ShockEvent } from '../events/events';

export type {
    Algorithm,
    CustomModel,
    CustomModelContext,
    HaltEvent,
    Innovations,
    PriceEvent,
    ShockEvent,
    Scenario,
    TickSizeFunction,
    TickSizePreset,
    Timeframe
};

/** A fixed tick, an exchange preset, or a function returning the tick at a price. */
export type TickSize = number | TickSizePreset | TickSizeFunction;

/** A point in time: a Date, epoch milliseconds, or a string `Date` can parse. */
export type DateInput = Date | number | string;

/** Daily trading session in local `HH:mm` time; `close` is exclusive and may be `'24:00'`. */
export interface TradingHours {
    open: string;
    close: string;
}

/**
 * Numeric format of generated prices: `'float'` rounds to two decimals and `'int'`
 * to whole numbers.
 */
export type DataType = 'float' | 'int';

/**
 * Options for {@link getStockPrices} and {@link getContStockPrices}.
 *
 * Rates are annualized and every generated step advances the model by
 * `1 / stepsPerYear` years (one day by default).
 *
 * @example
 * ```ts
 * const options: StockPriceOptions = {
 *     startPrice: 10000,
 *     length: 250,
 *     algorithm: 'GBM',
 *     volatility: 0.3,
 *     seed: 42
 * };
 * ```
 */
export interface StockPriceOptions {
    /** First price of the series. Must be non-negative. */
    startPrice: number;
    /**
     * Number of prices returned by {@link getStockPrices}, including the start price.
     * @defaultValue 100
     */
    length?: number;
    /**
     * Number of generated steps per year. Drift and volatility are annualized, so this
     * sets how far the model moves per step: 365 for daily steps, 252 for trading days,
     * 8760 for hourly steps.
     * @defaultValue derived from `timeframe`; 365 without one
     */
    stepsPerYear?: number;
    /**
     * Time of the start price. When set, `getStockPrices` also returns a timestamp for
     * every price, spaced by `timeframe`.
     */
    startDate?: DateInput;
    /**
     * Time between prices. When `stepsPerYear` is not set, it is derived from the
     * timeframe (for example 8760 for `'1h'`), so volatility stays annualized.
     * @defaultValue '1d'
     */
    timeframe?: Timeframe;
    /**
     * Skips Saturdays and Sundays in the timestamps. With no explicit `stepsPerYear`,
     * a year then counts only weekdays (about 261 daily steps).
     * @defaultValue false
     */
    skipWeekends?: boolean;
    /**
     * Dates with no trading, skipped in the timestamps. Strings must be `YYYY-MM-DD`
     * local dates; a Date or epoch milliseconds closes the local day it falls on.
     */
    holidays?: readonly DateInput[];
    /**
     * IANA time zone (for example `'Asia/Seoul'`) that weekends, holidays, and trading
     * hours are read in.
     * @defaultValue 'UTC'
     */
    timeZone?: string;
    /**
     * Daily session, read in `timeZone`. Intraday timestamps stay inside it and resume
     * at the next trading day's open; daily and weekly timestamps fall on the open.
     * With no explicit `stepsPerYear`, a day counts only the bars inside the session.
     */
    tradingHours?: TradingHours;
    /**
     * Annualized volatility. Must be non-negative.
     * @defaultValue 0.1
     */
    volatility?: number;
    /**
     * Annualized drift (expected rate of change).
     * @defaultValue 0.05
     */
    drift?: number;
    /**
     * Integer seed for reproducible output. Without a seed every call differs.
     */
    seed?: number;
    /**
     * Lower price bound. Leaving `min` and `max` both at 0 disables bounds.
     * @defaultValue 0
     */
    min?: number;
    /**
     * Upper price bound. Leaving `min` and `max` both at 0 disables bounds.
     * @defaultValue 0
     */
    max?: number;
    /**
     * Set the price to 0, permanently, once it falls to or below `delistingThreshold`.
     * While enabled, `min` and `max` are ignored.
     * @defaultValue false
     */
    delisting?: boolean;
    /**
     * With `delisting`, the price at or below which the stock is delisted.
     * @defaultValue 0.01
     */
    delistingThreshold?: number;
    /** Round every price, including the start price, to a multiple of this value. */
    step?: number;
    /**
     * Rounds every price to the exchange tick that applies at that price: a fixed
     * number, `'KRX'` for Korea Exchange tick tiers, or a function of the price. Cannot
     * be combined with `step`.
     */
    tickSize?: TickSize;
    /**
     * Largest move in a trading day, as a fraction of the previous day's close (the
     * start price on the first day): 0.3 keeps prices within +/-30%, like KRX. Days
     * come from the timestamps when `startDate` is set, otherwise from the number of
     * bars in a trading day. `min` and `max` take priority over the limit. Not
     * available for weekly timeframes.
     */
    dailyPriceLimit?: number;
    /**
     * Numeric format of the output.
     * @defaultValue 'float'
     */
    dataType?: DataType;
    /**
     * Decimal places of every price, from 0 to 12. Overrides the two decimals of
     * `dataType: 'float'`; must be 0 (or unset) with `dataType: 'int'`.
     * @defaultValue 2 for `'float'`, 0 for `'int'`
     */
    decimals?: number;
    /**
     * A market regime preset (`'bull'`, `'bear'`, `'sideways'`, `'crash'`, or
     * `'volatile'`) that fills in the algorithm, drift, volatility, and model
     * parameters. Options passed explicitly override the preset.
     */
    scenario?: Scenario;
    /**
     * Price the series ends at. The simulated path is bent toward it evenly in log
     * space (a Brownian bridge), keeping its day-to-day randomness. Only for
     * `getStockPrices` and `getCandles`; cannot be combined with `delisting` or
     * `dailyPriceLimit`, and must lie inside `min` and `max`.
     */
    endPrice?: number;
    /**
     * Scheduled market events: `{ type: 'shock', at: 30, change: -0.2 }` drops the
     * price 20% at index 30, and `{ type: 'halt', date: '2026-03-02', duration: 3 }`
     * freezes it for three periods from that date. Shocks pass through limits, bounds,
     * and formatting like any other move.
     */
    events?: readonly PriceEvent[];
    /**
     * Price model: a built-in model name, or a function `(price, context) => nextPrice`
     * that draws randomness only from `context.random` and `context.shock`.
     * @defaultValue 'RandomWalk'
     */
    algorithm?: Algorithm | CustomModel;
    /**
     * `OU` only: the level the price reverts toward.
     * @defaultValue the start price
     */
    longTermMean?: number;
    /**
     * `OU` only: how strongly the price is pulled back toward `longTermMean`, per year.
     * @defaultValue 0.15
     */
    reversionSpeed?: number;
    /**
     * `JumpDiffusion` only: expected number of jumps per year.
     * @defaultValue 1
     */
    jumpIntensity?: number;
    /**
     * `JumpDiffusion` only: mean log-size of a jump.
     * @defaultValue 0
     */
    jumpMean?: number;
    /**
     * `JumpDiffusion` only: volatility of the jump log-size.
     * @defaultValue 0.1
     */
    jumpVolatility?: number;
    /**
     * `GARCH` only: how strongly a large move raises the next step's volatility.
     * `garchAlpha + garchBeta` must be below 1.
     * @defaultValue 0.1
     */
    garchAlpha?: number;
    /**
     * `GARCH` only: how long high or low volatility persists; closer to
     * `1 - garchAlpha` means longer volatility regimes.
     * @defaultValue 0.85
     */
    garchBeta?: number;
    /**
     * Distribution of the models' random shocks. `'studentT'` gives fat tails: rare
     * large moves are far more likely than with `'normal'`, at the same volatility.
     * Applies to `GBM`, `OU`, `JumpDiffusion`, and `GARCH`; `RandomWalk` uses
     * uniform shocks and rejects it.
     * @defaultValue 'normal'
     */
    innovations?: Innovations;
    /**
     * Degrees of freedom of Student-t shocks, above 2. Lower values give fatter tails;
     * large values approach normal shocks.
     * @defaultValue 5
     */
    degreesOfFreedom?: number;
    /**
     * Continuous generator only: milliseconds between prices.
     * @defaultValue 60000
     */
    interval?: number;
    /** Continuous generator only: called by `start()`. */
    onStart?: () => void;
    /**
     * Continuous generator only: called with every new price. On the first tick
     * `previousPrice` is the start price.
     */
    onPrice?: (price: number, previousPrice: number | null) => void;
    /**
     * Continuous generator only: called after `onPrice` with the full tick, including
     * the change, change percent, and timestamp.
     */
    onTick?: (tick: PriceTick) => void;
    /** Continuous generator only: called when a running or paused generator stops. */
    onStop?: () => void;
    /** Continuous generator only: called after `onStop`. */
    onComplete?: () => void;
    /**
     * Continuous generator only: called when generating a price or `onPrice` throws.
     * Without it, errors are written to `console.error`.
     */
    onError?: (error: Error) => void;
}
