import type { Algorithm } from '../models/registry';
import type { DataType } from '../types/options';
import type { Innovations } from '../random/innovations';

// The single source of default option values. Every API reads defaults from here so
// the array and continuous generators cannot disagree.
export const DEFAULTS = {
    length: 100,
    subSteps: 20,
    baseVolume: 1_000_000,
    volumeVolatility: 0.5,
    volatility: 0.1,
    drift: 0.05,
    algorithm: 'RandomWalk' as Algorithm,
    min: 0,
    max: 0,
    delisting: false,
    skipWeekends: false,
    dataType: 'float' as DataType,
    interval: 60_000,
    reversionSpeed: 0.15,
    jumpIntensity: 1,
    jumpMean: 0,
    jumpVolatility: 0.1,
    garchAlpha: 0.1,
    garchBeta: 0.85,
    innovations: 'normal' as Innovations,
    degreesOfFreedom: 5,
    delistingThreshold: 0.01
} as const;
