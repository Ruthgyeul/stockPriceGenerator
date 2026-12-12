import type { RandomSource } from '../random/rng';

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
}

/** Per-step inputs a model needs besides its parameters. */
export interface StepContext {
    /** Length of the step in years. */
    dt: number;
    /** Source of the step's random draws. */
    random: RandomSource;
}

/**
 * Advances a price by one step. Step functions are pure: they only transform the
 * price, while bounds, delisting, and formatting are applied by the engine.
 */
export type ModelStep = (price: number, params: ModelParams, context: StepContext) => number;
