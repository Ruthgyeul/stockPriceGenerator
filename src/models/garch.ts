import type { ModelStep, PriceModel } from './types';

/**
 * GBM whose variance follows GARCH(1,1), so calm and turbulent periods cluster:
 *   h(t+1) = omega + alpha * h(t) * z(t)^2 + beta * h(t),  omega = volatility^2 (1 - alpha - beta)
 *   S(t+dt) = S(t) exp((drift - h(t) / 2) dt + sqrt(h(t) dt) z(t))
 * Variances are annualized, and the long-run variance is volatility^2, so
 * `volatility` keeps its meaning as the average annual volatility.
 */
const garchStep: ModelStep = (price, params, { dt, shock, state }) => {
    const { volatility, drift, garchAlpha, garchBeta } = params;
    const variance = state.variance ?? volatility * volatility;
    const z = shock();

    const longRunWeight = (1 - garchAlpha - garchBeta) * volatility * volatility;
    state.variance = longRunWeight + garchAlpha * variance * z * z + garchBeta * variance;

    return price * Math.exp((drift - 0.5 * variance) * dt + Math.sqrt(variance * dt) * z);
};

export const garchModel: PriceModel = {
    name: 'GARCH',
    parameters: ['garchAlpha', 'garchBeta'],
    createState: ({ volatility }) => ({ variance: volatility * volatility }),
    step: garchStep
};
