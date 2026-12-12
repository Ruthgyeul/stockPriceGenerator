import { DAYS_PER_YEAR } from '../core/constants';
import { DAY_MS, timeframeToMs } from './timeframe';
import type { Timeframe } from './timeframe';

const WEEKDAY_SHARE = 5 / 7;

export interface StepsPerYearInput {
    timeframe: Timeframe;
    skipWeekends: boolean;
}

/**
 * Number of steps in a year for a calendar, so annualized drift and volatility keep
 * their meaning whatever the step length. A daily timeframe gives `DAYS_PER_YEAR`, or
 * about 261 when weekends are skipped. Holidays are too few to be counted.
 */
export function deriveStepsPerYear({ timeframe, skipWeekends }: StepsPerYearInput): number {
    const stepMs = timeframeToMs(timeframe);
    if (stepMs > DAY_MS) return (DAYS_PER_YEAR * DAY_MS) / stepMs;

    const tradingDays = DAYS_PER_YEAR * (skipWeekends ? WEEKDAY_SHARE : 1);
    return tradingDays * (DAY_MS / stepMs);
}
