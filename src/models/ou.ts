import type { ModelStep, PriceModel } from './types';
import { standardNormal } from '../random/gaussian';

/**
 * Ornstein-Uhlenbeck process on the log price, X = ln S:
 * dX = reversionSpeed (ln longTermMean - X) dt + volatility sqrt(dt) Z.
 * Working in log space keeps the parameters on the same relative scale as GBM and
 * keeps the price positive.
 */
const ouStep: ModelStep = (price, { volatility, longTermMean, reversionSpeed }, { dt, random }) => {
    const z = standardNormal(random);
    const mu = Math.max(longTermMean, Number.EPSILON);
    const logCurrent = Math.log(Math.max(price, Number.EPSILON));
    const logChange =
        reversionSpeed * (Math.log(mu) - logCurrent) * dt + volatility * Math.sqrt(dt) * z;
    return Math.exp(logCurrent + logChange);
};

export const ouModel: PriceModel = {
    name: 'OU',
    parameters: ['longTermMean', 'reversionSpeed'],
    step: ouStep
};
