import { DAYS_PER_YEAR } from '../core/constants';
import { DAY_MS, timeframeToMs } from './timeframe';
import type { Timeframe } from './timeframe';

export interface StepsPerYearInput {
    timeframe: Timeframe;
}

/**
 * Number of steps in a year for a timeframe, so annualized drift and volatility keep
 * their meaning whatever the step length. A daily timeframe gives `DAYS_PER_YEAR`.
 */
export function deriveStepsPerYear({ timeframe }: StepsPerYearInput): number {
    return (DAYS_PER_YEAR * DAY_MS) / timeframeToMs(timeframe);
}
