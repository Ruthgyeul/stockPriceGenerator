import type { AlgorithmParams } from './algorithmParams';
import { createAuxiliaryRandom, createTickRandom } from '../../random/rng';
import { standardNormal } from '../../random/gaussian';
import { applyBounds } from '../../constraints/bounds';
import { applyDelisting } from '../../constraints/delisting';
import { roundToDataType } from '../../format/decimals';
import { STEP_IN_YEARS } from '../../core/constants';
import { DEFAULTS } from '../../core/defaults';

// Merton jump-diffusion: standard GBM diffusion plus an occasional Poisson-driven jump,
// so the series can spike/crash instead of only ever drifting smoothly like GBM.
export function JumpDiffusion({
    currentPrice,
    volatility,
    drift,
    seed,
    min = 0,
    max = 0,
    delisting = false,
    dataType = 'float',
    jumpIntensity = DEFAULTS.jumpIntensity,
    jumpMean = DEFAULTS.jumpMean,
    jumpVolatility = DEFAULTS.jumpVolatility
}: AlgorithmParams): number {
    const dt = STEP_IN_YEARS;

    const random = createTickRandom(seed);
    const z = standardNormal(random);

    const diffusion = Math.exp(
        (drift - 0.5 * volatility * volatility) * dt + volatility * Math.sqrt(dt) * z
    );

    // A jump fires this tick with probability jumpIntensity * dt (Poisson thinning for small dt).
    const jumpDraw = random.next();
    let jump = 1;
    if (jumpDraw < jumpIntensity * dt) {
        const jumpZ = standardNormal(random);
        jump = Math.exp(jumpMean + jumpVolatility * jumpZ);
    }

    let nextPrice = currentPrice * diffusion * jump;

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
