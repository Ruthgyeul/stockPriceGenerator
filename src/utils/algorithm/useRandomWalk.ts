import type { AlgorithmParams } from './algorithmParams';
import { createAuxiliaryRandom, createTickRandom } from '../../random/rng';
import { applyBounds } from '../../constraints/bounds';
import { applyDelisting } from '../../constraints/delisting';
import { roundToDataType } from '../../format/decimals';
import { STEP_IN_YEARS } from '../../core/constants';
import { DEFAULTS } from '../../core/defaults';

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
        nextPrice = applyDelisting(nextPrice, DEFAULTS.delistingThreshold);
    } else {
        // Check min and max limits
        nextPrice = applyBounds(nextPrice, min, max, createAuxiliaryRandom(seed));
    }

    // Output with specified data type
    return roundToDataType(nextPrice, dataType);
}
