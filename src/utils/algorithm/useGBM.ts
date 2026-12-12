import type { AlgorithmParams } from './algorithmParams';
import { createAuxiliaryRandom, createTickRandom } from '../../random/rng';
import { standardNormal } from '../../random/gaussian';
import { minMaxCheck } from '../minMaxCheck';
import { killStock } from '../killStock';
import { outputType } from '../outputType';
import { STEP_IN_YEARS } from '../../core/constants';

export function GBM({
    currentPrice,
    volatility,
    drift,
    seed,
    min = 0,
    max = 0,
    delisting = false,
    dataType = 'float'
}: AlgorithmParams): number {
    const dt = STEP_IN_YEARS;

    const random = createTickRandom(seed);
    const z = standardNormal(random);

    const change = Math.exp(
        (drift - 0.5 * volatility * volatility) * dt + volatility * Math.sqrt(dt) * z
    );

    let nextPrice = currentPrice * change;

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
