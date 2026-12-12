import type { PriceModel } from './types';
import { createCustomModel } from './custom';
import type { CustomModel } from './custom';
import { randomWalkModel } from './randomWalk';
import { gbmModel } from './gbm';
import { ouModel } from './ou';
import { jumpDiffusionModel } from './jumpDiffusion';
import { garchModel } from './garch';

/**
 * Every built-in model, keyed by the name used in the `algorithm` option.
 * Adding a model means adding its file and one entry here.
 */
export const MODELS = {
    RandomWalk: randomWalkModel,
    GBM: gbmModel,
    OU: ouModel,
    JumpDiffusion: jumpDiffusionModel,
    GARCH: garchModel
} as const satisfies Record<string, PriceModel>;

/** Name of a built-in price model. */
export type Algorithm = keyof typeof MODELS;

/** Names of the built-in models, in registry order. */
export const ALGORITHMS = Object.keys(MODELS) as Algorithm[];

/** Whether a value names a built-in model. */
export function isAlgorithm(value: unknown): value is Algorithm {
    return typeof value === 'string' && Object.hasOwn(MODELS, value);
}

/** Looks up a built-in model by name. */
export function getModel(name: Algorithm): PriceModel {
    return MODELS[name];
}

/** Resolves the `algorithm` option: a built-in model name or a custom model function. */
export function resolveModel(algorithm: Algorithm | CustomModel): PriceModel {
    return typeof algorithm === 'function' ? createCustomModel(algorithm) : getModel(algorithm);
}
