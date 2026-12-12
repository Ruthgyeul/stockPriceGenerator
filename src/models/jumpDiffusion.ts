import type { ModelStep, PriceModel } from './types';
import { standardNormal } from '../random/gaussian';

/**
 * Merton jump-diffusion: a GBM step multiplied by an occasional jump. A jump fires
 * with probability jumpIntensity * dt (Poisson thinning for small dt) and has a
 * log-normal size exp(jumpMean + jumpVolatility Z).
 */
const jumpDiffusionStep: ModelStep = (
    price,
    { volatility, drift, jumpIntensity, jumpMean, jumpVolatility },
    { dt, random }
) => {
    const z = standardNormal(random);
    const diffusion = Math.exp(
        (drift - 0.5 * volatility * volatility) * dt + volatility * Math.sqrt(dt) * z
    );

    let jump = 1;
    if (random.next() < jumpIntensity * dt) {
        jump = Math.exp(jumpMean + jumpVolatility * standardNormal(random));
    }

    return price * diffusion * jump;
};

export const jumpDiffusionModel: PriceModel = {
    name: 'JumpDiffusion',
    parameters: ['jumpIntensity', 'jumpMean', 'jumpVolatility'],
    step: jumpDiffusionStep
};
