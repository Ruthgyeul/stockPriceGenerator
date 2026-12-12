import { DAYS_PER_YEAR } from '../core/constants';
import { DAY_MS, timeframeToMs } from './timeframe';
import type { Timeframe } from './timeframe';
import type { Session } from './session';

const WEEKDAY_SHARE = 5 / 7;

export interface StepsPerYearInput {
    timeframe: Timeframe;
    skipWeekends: boolean;
    session?: Session | undefined;
}

/**
 * Number of steps in a year for a calendar, so annualized drift and volatility keep
 * their meaning whatever the step length. A daily timeframe gives `DAYS_PER_YEAR`, or
 * about 261 when weekends are skipped. Intraday timeframes count the bars inside the
 * trading session. Holidays are too few to be counted.
 */
export function deriveStepsPerYear({
    timeframe,
    skipWeekends,
    session
}: StepsPerYearInput): number {
    const stepMs = timeframeToMs(timeframe);
    if (stepMs > DAY_MS) return (DAYS_PER_YEAR * DAY_MS) / stepMs;

    const tradingDays = DAYS_PER_YEAR * (skipWeekends ? WEEKDAY_SHARE : 1);
    return tradingDays * barsPerTradingDay(timeframe, session);
}

/**
 * Bars in one trading day: one per started step inside the session (7 hourly bars for
 * 09:00-15:30), and 1 for daily or longer timeframes.
 */
export function barsPerTradingDay(timeframe: Timeframe, session: Session | undefined): number {
    const stepMs = timeframeToMs(timeframe);
    if (stepMs >= DAY_MS) return 1;
    const tradingMsPerDay = session ? session.closeMs - session.openMs : DAY_MS;
    return Math.ceil(tradingMsPerDay / stepMs);
}
