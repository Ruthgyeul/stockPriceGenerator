import type { ModelStep, PriceModel } from './types';

/**
 * Log-price random walk with a uniform shock in [-1, 1]:
 * ln S(t+dt) = ln S(t) + (drift - volatility^2 / 2) dt + volatility sqrt(dt) e.
 * The shock has a standard deviation of 1/sqrt(3), so the realized volatility is
 * about volatility / sqrt(3).
 */
const randomWalkStep: ModelStep = (price, { volatility, drift }, { dt, random }) => {
    const epsilon = (random.next() - 0.5) * 2;
    const driftTerm = (drift - 0.5 * volatility ** 2) * dt;
    const diffusionTerm = volatility * Math.sqrt(dt) * epsilon;
    return price * Math.exp(driftTerm + diffusionTerm);
};

export const randomWalkModel: PriceModel = {
    name: 'RandomWalk',
    parameters: [],
    step: randomWalkStep
};
