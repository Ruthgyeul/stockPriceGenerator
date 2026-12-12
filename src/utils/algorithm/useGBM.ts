import type { AlgorithmParams } from './algorithmParams';
import { createAuxiliaryRandom, createTickRandom } from '../../random/rng';
import { standardNormal } from '../../random/gaussian';
import { applyBounds } from '../../constraints/bounds';
import { applyDelisting } from '../../constraints/delisting';
import { roundToDataType } from '../../format/decimals';
import { STEP_IN_YEARS } from '../../core/constants';
import { DEFAULTS } from '../../core/defaults';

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
        nextPrice = applyDelisting(nextPrice, DEFAULTS.delistingThreshold);
    } else {
        // Check min and max limits
        nextPrice = applyBounds(nextPrice, min, max, createAuxiliaryRandom(seed));
    }

    // Output with specified data type
    return roundToDataType(nextPrice, dataType);
}
