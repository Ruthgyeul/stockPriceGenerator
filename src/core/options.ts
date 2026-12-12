import type { StockPriceOptions, DataType } from '../types/options';
import type { Algorithm } from '../models/registry';
import type { CustomModel } from '../models/custom';
import { DEFAULTS } from './defaults';
import { decimalsForDataType } from '../format/decimals';
import { toEpochMs } from '../calendar/dateInput';
import { DEFAULT_TIMEFRAME } from '../calendar/timeframe';
import type { Timeframe } from '../calendar/timeframe';
import { deriveStepsPerYear } from '../calendar/stepsPerYear';
import { createZone, UTC } from '../calendar/timeZone';
import { toHolidaySet } from '../calendar/holidays';
import { parseSession } from '../calendar/session';
import type { Session } from '../calendar/session';
import { toTickSizeFunction } from '../format/tickSize';
import type { TickSizeFunction } from '../format/tickSize';
import { applyScenario } from '../scenarios/presets';
import type { Innovations } from '../random/innovations';
import type { PriceEvent } from '../events/events';

/**
 * Options with every default applied. The engine only ever reads resolved options,
 * so defaults are decided in one place (here) instead of at each call site.
 */
export interface ResolvedOptions {
    startPrice: number;
    length: number;
    stepsPerYear: number;
    timeframe: Timeframe;
    timeZone: string;
    skipWeekends: boolean;
    /** Holidays as YYYY-MM-DD keys in `timeZone`. */
    holidays: ReadonlySet<string>;
    /** Daily trading session, or undefined to trade around the clock. */
    session: Session | undefined;
    /** Epoch milliseconds of the start price, or undefined when no timestamps are wanted. */
    startTime: number | undefined;
    volatility: number;
    drift: number;
    algorithm: Algorithm | CustomModel;
    seed: number | undefined;
    min: number;
    max: number;
    delisting: boolean;
    delistingThreshold: number;
    dataType: DataType;
    /** Decimal places of the output, derived from dataType when not set. */
    decimals: number;
    step: number | undefined;
    /** Tick size at a price, or undefined when prices are not rounded to ticks. */
    tickSize: TickSizeFunction | undefined;
    /** Daily limit as a fraction of the reference price, or undefined for none. */
    dailyPriceLimit: number | undefined;
    /** Price the series must end at, or undefined to let it end anywhere. */
    endPrice: number | undefined;
    /** Scheduled shocks and halts, in the order given. */
    events: readonly PriceEvent[];
    longTermMean: number;
    reversionSpeed: number;
    jumpIntensity: number;
    jumpMean: number;
    jumpVolatility: number;
    garchAlpha: number;
    garchBeta: number;
    innovations: Innovations;
    degreesOfFreedom: number;
    interval: number;
}

export function resolveOptions(given: StockPriceOptions): ResolvedOptions {
    const options = applyScenario(given);
    const timeframe = options.timeframe ?? DEFAULT_TIMEFRAME;
    const timeZone = options.timeZone ?? UTC;
    const skipWeekends = options.skipWeekends ?? DEFAULTS.skipWeekends;
    const session = options.tradingHours && parseSession(options.tradingHours);
    return {
        startPrice: options.startPrice,
        length: options.length ?? DEFAULTS.length,
        stepsPerYear:
            options.stepsPerYear ?? deriveStepsPerYear({ timeframe, skipWeekends, session }),
        timeframe,
        timeZone,
        skipWeekends,
        session,
        holidays: toHolidaySet(options.holidays ?? [], createZone(timeZone)),
        startTime: options.startDate === undefined ? undefined : toEpochMs(options.startDate),
        volatility: options.volatility ?? DEFAULTS.volatility,
        drift: options.drift ?? DEFAULTS.drift,
        algorithm: options.algorithm ?? DEFAULTS.algorithm,
        seed: options.seed,
        min: options.min ?? DEFAULTS.min,
        max: options.max ?? DEFAULTS.max,
        delisting: options.delisting ?? DEFAULTS.delisting,
        delistingThreshold: options.delistingThreshold ?? DEFAULTS.delistingThreshold,
        dataType: options.dataType ?? DEFAULTS.dataType,
        decimals: options.decimals ?? decimalsForDataType(options.dataType ?? DEFAULTS.dataType),
        step: options.step,
        dailyPriceLimit: options.dailyPriceLimit,
        endPrice: options.endPrice,
        events: options.events ?? [],
        tickSize: options.tickSize === undefined ? undefined : toTickSizeFunction(options.tickSize),
        longTermMean: options.longTermMean ?? options.startPrice,
        reversionSpeed: options.reversionSpeed ?? DEFAULTS.reversionSpeed,
        jumpIntensity: options.jumpIntensity ?? DEFAULTS.jumpIntensity,
        jumpMean: options.jumpMean ?? DEFAULTS.jumpMean,
        jumpVolatility: options.jumpVolatility ?? DEFAULTS.jumpVolatility,
        garchAlpha: options.garchAlpha ?? DEFAULTS.garchAlpha,
        garchBeta: options.garchBeta ?? DEFAULTS.garchBeta,
        innovations: options.innovations ?? DEFAULTS.innovations,
        degreesOfFreedom: options.degreesOfFreedom ?? DEFAULTS.degreesOfFreedom,
        // An interval of 0 falls back to the default, as it always has.
        interval: options.interval || DEFAULTS.interval
    };
}
