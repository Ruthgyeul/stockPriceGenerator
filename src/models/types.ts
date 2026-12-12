import type { RandomSource } from '../random/rng';
import type { ShockSource } from '../random/innovations';

/** Model parameters, with defaults already applied. */
export interface ModelParams {
    /** Annualized volatility. */
    volatility: number;
    /** Annualized drift. */
    drift: number;
    /** OU: level the price reverts toward. */
    longTermMean: number;
    /** OU: how fast the price reverts toward `longTermMean`. */
    reversionSpeed: number;
    /** JumpDiffusion: expected number of jumps per year. */
    jumpIntensity: number;
    /** JumpDiffusion: mean log-size of a jump. */
    jumpMean: number;
    /** JumpDiffusion: volatility of the jump log-size. */
    jumpVolatility: number;
    /** GARCH: weight of the last squared shock in the next variance. */
    garchAlpha: number;
    /** GARCH: weight of the last variance in the next variance. */
    garchBeta: number;
}

/**
 * Mutable state a model carries from one step to the next, such as GARCH's current
 * variance. The engine creates it once per series and passes it to every step.
 */
export type ModelState = Record<string, number>;

/** Per-step inputs a model needs besides its parameters. */
export interface StepContext {
    /** Length of the step in years. */
    dt: number;
    /** Source of the step's random draws. */
    random: RandomSource;
    /**
     * Draws the step's main unit-variance shock: normal, or Student-t with the
     * `innovations` option. Models use it for diffusion and `random` for anything else.
     */
    shock: ShockSource;
    /** The model's state, from `createState`; empty for stateless models. */
    state: ModelState;
}

/**
 * Advances a price by one step. Step functions only transform the price (and update
 * `context.state`); bounds, delisting, and formatting are applied by the engine.
 */
export type ModelStep = (price: number, params: ModelParams, context: StepContext) => number;

/** A price model that can be selected with the `algorithm` option. */
export interface PriceModel {
    /** Name used in the `algorithm` option. */
    readonly name: string;
    /** Model-specific parameters it reads, besides volatility and drift. */
    readonly parameters: readonly (keyof ModelParams)[];
    /** Creates the state of a new series; leave out for stateless models. */
    readonly createState?: (params: ModelParams) => ModelState;
    /** Advances the price by one step. */
    readonly step: ModelStep;
}
