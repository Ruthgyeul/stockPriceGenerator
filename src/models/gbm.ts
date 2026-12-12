import type { ModelStep } from './types';
import { standardNormal } from '../random/gaussian';

/**
 * Geometric Brownian motion:
 * S(t+dt) = S(t) exp((drift - volatility^2 / 2) dt + volatility sqrt(dt) Z), Z ~ N(0, 1).
 */
export const gbmStep: ModelStep = (price, { volatility, drift }, { dt, random }) => {
    const z = standardNormal(random);
    return (
        price *
        Math.exp((drift - 0.5 * volatility * volatility) * dt + volatility * Math.sqrt(dt) * z)
    );
};
