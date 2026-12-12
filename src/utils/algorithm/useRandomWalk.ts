import type { AlgorithmParams } from './algorithmParams';
import { createAuxiliaryRandom, createTickRandom } from '../../random/rng';
import { minMaxCheck } from '../minMaxCheck';
import { killStock } from '../killStock';
import { outputType } from '../outputType';
import { STEP_IN_YEARS } from '../../core/constants';

export function RandomWalk({
    currentPrice,
    volatility,
    drift,
    seed,
    min = 0,
    max = 0,
    delisting = false,
    dataType = 'float'
}: AlgorithmParams): number {
    const random = createTickRandom(seed).next();
    const epsilon = (random - 0.5) * 2; // scale to [-1, 1]
    const dt = STEP_IN_YEARS;

    const driftTerm = (drift - 0.5 * volatility ** 2) * dt;
    const diffusionTerm = volatility * Math.sqrt(dt) * epsilon;

    let nextPrice = currentPrice * Math.exp(driftTerm + diffusionTerm);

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
