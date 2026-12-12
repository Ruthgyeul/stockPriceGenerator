import type { AlgorithmParams } from './algorithmParams';
import { createAuxiliaryRandom, createTickRandom } from '../../random/rng';
import { standardNormal } from '../../random/gaussian';
import { minMaxCheck } from '../minMaxCheck';
import { killStock } from '../killStock';
import { outputType } from '../outputType';
import { STEP_IN_YEARS } from '../../core/constants';
import { DEFAULTS } from '../../core/defaults';

// Ornstein-Uhlenbeck applied to log-price: dX = reversionSpeed * (ln(longTermMean) - X) * dt + volatility * sqrt(dt) * dW,
// then nextPrice = exp(X + dX). Working in log-space keeps volatility/reversionSpeed on the same relative
// scale as GBM/RandomWalk (instead of a fixed-dollar move) and keeps the price positive between ticks.
export function OU({
    currentPrice,
    volatility,
    longTermMean,
    reversionSpeed = DEFAULTS.reversionSpeed,
    seed,
    min = 0,
    max = 0,
    delisting = false,
    dataType = 'float'
}: AlgorithmParams): number {
    const dt = STEP_IN_YEARS;
    const mu = Math.max(longTermMean ?? currentPrice, Number.EPSILON);

    const random = createTickRandom(seed);
    const z = standardNormal(random);

    const logCurrent = Math.log(Math.max(currentPrice, Number.EPSILON));
    const logChange =
        reversionSpeed * (Math.log(mu) - logCurrent) * dt + volatility * Math.sqrt(dt) * z;

    let nextPrice = Math.exp(logCurrent + logChange);

    // Check if delisting is enabled
    if (delisting) {
        // Delisting logic
        nextPrice = killStock(nextPrice);
    } else {
        // Check min and max limits
        nextPrice = minMaxCheck(min, max, nextPrice, createAuxiliaryRandom(seed));
    }

    // Output with specified data type
    return outputType(nextPrice, dataType);
}
