import type { Algorithm } from '../models/registry';
import type { DataType } from '../types';
import { DAYS_PER_YEAR } from './constants';

// The single source of default option values. Every API reads defaults from here so
// the array and continuous generators cannot disagree.
export const DEFAULTS = {
    length: 100,
    stepsPerYear: DAYS_PER_YEAR,
    volatility: 0.1,
    drift: 0.05,
    algorithm: 'RandomWalk' as Algorithm,
    min: 0,
    max: 0,
    delisting: false,
    dataType: 'float' as DataType,
    interval: 60_000,
    reversionSpeed: 0.15,
    jumpIntensity: 1,
    jumpMean: 0,
    jumpVolatility: 0.1,
    delistingThreshold: 0.01
} as const;
