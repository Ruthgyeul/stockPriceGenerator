import type { StockPriceOptions } from '../types/options';
import { isAlgorithm, ALGORITHMS } from '../models/registry';
import { StockPriceOptionsError } from './errors';
import { MAX_DECIMALS, MAX_LENGTH, MAX_TIMER_DELAY } from './constants';
import { DAY_MS, isTimeframe, TIMEFRAME_NAMES, timeframeToMs } from '../calendar/timeframe';
import { isDateInput, toEpochMs } from '../calendar/dateInput';
import { isHolidayInput } from '../calendar/holidays';
import { isValidTimeZone } from '../calendar/timeZone';
import { isTradingHours } from '../calendar/session';
import { isTickSizePreset, TICK_SIZE_PRESET_NAMES } from '../format/tickSize';
import { isScenario, SCENARIO_NAMES } from '../scenarios/presets';
import { INNOVATIONS } from '../random/innovations';
import { DEFAULTS } from './defaults';
import { validateEvents } from '../events/validate';

// Option errors fail fast and synchronously, before any price is generated.

/** Keys of `T` whose values are optional numbers. */
type NumericKey<T> = {
    [K in keyof T]-?: T[K] extends number | undefined ? K : never;
}[keyof T] &
    string;

export interface NumberRule {
    /** Smallest allowed value. */
    min?: number;
    /** Whether `min` itself is excluded. */
    exclusiveMin?: boolean;
    /** Largest allowed value. */
    max?: number;
    /** Whether the value must be an integer. */
    integer?: boolean;
    /** How the requirement reads in the error message, e.g. "a positive integer". */
    expected: string;
}

const DATA_TYPES = ['float', 'int'] as const;
const BOOLEANS = ['delisting', 'skipWeekends'] as const;
const CALLBACKS = ['onStart', 'onPrice', 'onTick', 'onStop', 'onComplete', 'onError'] as const;

function fail(code: StockPriceOptionsError['code'], option: string, message: string): never {
    throw new StockPriceOptionsError(code, option, message);
}

/** Checks an optional numeric option. Undefined values are skipped so defaults apply. */
export function checkNumber<T extends object>(
    options: T,
    name: NumericKey<T>,
    rule: NumberRule
): void {
    const value: unknown = options[name];
    if (value === undefined) return;

    const message = `${name} must be ${rule.expected}`;
    if (typeof value !== 'number' || !Number.isFinite(value)) {
        fail('INVALID_NUMBER', name, message);
    }
    if (rule.integer && !Number.isInteger(value)) {
        fail('NOT_AN_INTEGER', name, message);
    }
    const belowMin =
        rule.min !== undefined && (rule.exclusiveMin ? value <= rule.min : value < rule.min);
    const aboveMax = rule.max !== undefined && value > rule.max;
    if (belowMin || aboveMax) {
        fail('OUT_OF_RANGE', name, message);
    }
}

function checkOneOf(
    name: string,
    value: unknown,
    allowed: readonly string[],
    isAllowed: (value: unknown) => boolean
): void {
    if (value === undefined || isAllowed(value)) return;
    fail(
        'INVALID_VALUE',
        name,
        `${name} must be one of ${allowed.map((v) => `'${v}'`).join(', ')}`
    );
}

function checkTypes(options: StockPriceOptions): void {
    for (const name of BOOLEANS) {
        const value: unknown = options[name];
        if (value !== undefined && typeof value !== 'boolean') {
            fail('INVALID_VALUE', name, `${name} must be a boolean`);
        }
    }
    for (const name of CALLBACKS) {
        const callback: unknown = options[name];
        if (callback !== undefined && typeof callback !== 'function') {
            fail('INVALID_VALUE', name, `${name} must be a function`);
        }
    }
}

function checkDate(name: 'startDate', value: unknown): void {
    if (value === undefined) return;
    if (!isDateInput(value) || Number.isNaN(toEpochMs(value))) {
        fail(
            'INVALID_VALUE',
            name,
            `${name} must be a valid Date, epoch milliseconds, or date string`
        );
    }
}

function checkCalendar(options: StockPriceOptions): void {
    const timeZone: unknown = options.timeZone;
    if (timeZone !== undefined && (typeof timeZone !== 'string' || !isValidTimeZone(timeZone))) {
        fail('INVALID_VALUE', 'timeZone', 'timeZone must be an IANA time zone name');
    }
    const holidays: unknown = options.holidays;
    if (holidays !== undefined && (!Array.isArray(holidays) || !holidays.every(isHolidayInput))) {
        fail(
            'INVALID_VALUE',
            'holidays',
            'holidays must be an array of YYYY-MM-DD strings, Dates, or epoch milliseconds'
        );
    }
    if (options.tradingHours !== undefined && !isTradingHours(options.tradingHours)) {
        fail(
            'INVALID_VALUE',
            'tradingHours',
            "tradingHours must be { open, close } in 'HH:mm' with open before close"
        );
    }
}

function checkTickSize(options: StockPriceOptions): void {
    const tickSize: unknown = options.tickSize;
    if (tickSize === undefined || typeof tickSize === 'function') return;
    const validNumber = typeof tickSize === 'number' && Number.isFinite(tickSize) && tickSize > 0;
    if (!validNumber && !isTickSizePreset(tickSize)) {
        const presets = TICK_SIZE_PRESET_NAMES.map((name) => `'${name}'`).join(', ');
        fail(
            'INVALID_VALUE',
            'tickSize',
            `tickSize must be a positive number, a function, or one of ${presets}`
        );
    }
}

function checkEndPrice(options: StockPriceOptions): void {
    const { endPrice, min = 0, max = 0 } = options;
    if (endPrice === undefined) return;

    const conflict = (option: string, message: string): never =>
        fail('CONFLICTING_OPTIONS', option, message);
    if (options.delisting) conflict('endPrice', 'endPrice cannot be combined with delisting');
    if (options.dailyPriceLimit !== undefined) {
        conflict('endPrice', 'endPrice cannot be combined with dailyPriceLimit');
    }
    if (options.startPrice === 0) conflict('endPrice', 'endPrice needs a positive startPrice');
    if (endPrice < min || (max > 0 && endPrice > max)) {
        conflict('endPrice', 'endPrice must lie inside min and max');
    }
}

/**
 * Rejects options that only make sense for a finite series, for the APIs that
 * produce prices one at a time.
 */
export function rejectSeriesOnlyOptions(options: StockPriceOptions): void {
    if (options.endPrice !== undefined) {
        fail(
            'CONFLICTING_OPTIONS',
            'endPrice',
            'endPrice is only supported by getStockPrices and getCandles'
        );
    }
}

/**
 * Validates options before they are resolved.
 *
 * @throws StockPriceOptionsError for the first invalid option found.
 */
export function validateOptions(options: StockPriceOptions): void {
    // startPrice is required by the type, but JavaScript callers can still omit it.
    const startPrice: unknown = options.startPrice;
    if (startPrice === undefined) {
        fail('INVALID_NUMBER', 'startPrice', 'startPrice must be a non-negative number');
    }
    checkNumber(options, 'startPrice', { min: 0, expected: 'a non-negative number' });
    checkNumber(options, 'length', {
        min: 1,
        max: MAX_LENGTH,
        integer: true,
        expected: `a positive integer no greater than ${MAX_LENGTH.toLocaleString('en-US')}`
    });
    checkNumber(options, 'stepsPerYear', {
        min: 0,
        exclusiveMin: true,
        expected: 'a positive number'
    });
    checkNumber(options, 'volatility', { min: 0, expected: 'a non-negative number' });
    checkNumber(options, 'drift', { expected: 'a finite number' });
    checkNumber(options, 'seed', {
        integer: true,
        min: Number.MIN_SAFE_INTEGER,
        max: Number.MAX_SAFE_INTEGER,
        expected: 'a safe integer'
    });
    checkNumber(options, 'min', { min: 0, expected: 'a non-negative number' });
    checkNumber(options, 'max', { min: 0, expected: 'a non-negative number' });
    checkNumber(options, 'decimals', {
        min: 0,
        max: MAX_DECIMALS,
        integer: true,
        expected: `an integer from 0 to ${MAX_DECIMALS}`
    });
    // 0 keeps its historical meaning of "no step".
    checkNumber(options, 'step', { min: 0, expected: 'a non-negative number' });
    checkNumber(options, 'endPrice', {
        min: 0,
        exclusiveMin: true,
        expected: 'a positive number'
    });
    checkNumber(options, 'dailyPriceLimit', {
        min: 0,
        exclusiveMin: true,
        max: 1,
        expected: 'a fraction greater than 0 and at most 1'
    });
    checkNumber(options, 'delistingThreshold', { min: 0, expected: 'a non-negative number' });
    checkNumber(options, 'longTermMean', {
        min: 0,
        exclusiveMin: true,
        expected: 'a positive number'
    });
    checkNumber(options, 'reversionSpeed', { min: 0, expected: 'a non-negative number' });
    // Values above one jump per step are accepted and simply jump on every step.
    checkNumber(options, 'jumpIntensity', { min: 0, expected: 'a non-negative number' });
    checkNumber(options, 'jumpMean', { expected: 'a finite number' });
    checkNumber(options, 'jumpVolatility', { min: 0, expected: 'a non-negative number' });
    checkNumber(options, 'garchAlpha', { min: 0, max: 1, expected: 'a number from 0 to 1' });
    checkNumber(options, 'garchBeta', { min: 0, max: 1, expected: 'a number from 0 to 1' });
    checkNumber(options, 'degreesOfFreedom', {
        min: 2,
        exclusiveMin: true,
        expected: 'a number greater than 2'
    });

    // 0 keeps its historical meaning of "use the default interval".
    checkNumber(options, 'interval', {
        min: 0,
        max: MAX_TIMER_DELAY,
        expected: `a non-negative number of milliseconds no greater than ${MAX_TIMER_DELAY}`
    });

    checkOneOf(
        'algorithm',
        options.algorithm,
        [...ALGORITHMS, '(a custom model function)'],
        (value) => isAlgorithm(value) || typeof value === 'function'
    );
    checkOneOf('innovations', options.innovations, INNOVATIONS, (value) =>
        INNOVATIONS.some((name) => name === value)
    );
    checkOneOf('scenario', options.scenario, SCENARIO_NAMES, isScenario);
    checkOneOf('timeframe', options.timeframe, TIMEFRAME_NAMES, isTimeframe);
    checkDate('startDate', options.startDate);
    checkCalendar(options);
    checkTickSize(options);
    validateEvents(options);
    checkOneOf('dataType', options.dataType, DATA_TYPES, (value) =>
        DATA_TYPES.some((type) => type === value)
    );
    checkTypes(options);

    if (options.dataType === 'int' && options.decimals !== undefined && options.decimals > 0) {
        fail('CONFLICTING_OPTIONS', 'decimals', "decimals must be 0 when dataType is 'int'");
    }

    if (options.tickSize !== undefined && options.step !== undefined && options.step > 0) {
        fail('CONFLICTING_OPTIONS', 'tickSize', 'tickSize cannot be combined with step');
    }

    const { timeframe } = options;
    if (
        options.dailyPriceLimit !== undefined &&
        timeframe !== undefined &&
        timeframeToMs(timeframe) > DAY_MS
    ) {
        fail(
            'CONFLICTING_OPTIONS',
            'dailyPriceLimit',
            `dailyPriceLimit cannot be used with the '${timeframe}' timeframe`
        );
    }

    // max: 0 means "no upper bound", so only a positive max can conflict with min.
    const { min = 0, max = 0 } = options;
    if (max > 0 && min > max) {
        fail('CONFLICTING_OPTIONS', 'min', 'min must not be greater than max');
    }
    checkEndPrice(options);

    // A stationary GARCH variance needs alpha + beta < 1. Other models ignore both
    // coefficients, and no scenario selects GARCH, so only an explicit choice counts.
    const garchAlpha = options.garchAlpha ?? DEFAULTS.garchAlpha;
    const garchBeta = options.garchBeta ?? DEFAULTS.garchBeta;
    if (options.algorithm === 'GARCH' && garchAlpha + garchBeta >= 1) {
        fail('CONFLICTING_OPTIONS', 'garchBeta', 'garchAlpha + garchBeta must be below 1');
    }

    // RandomWalk draws uniform shocks of its own, so other shock shapes do not apply.
    const algorithm = options.algorithm ?? (options.scenario ? undefined : 'RandomWalk');
    if (options.innovations === 'studentT' && algorithm === 'RandomWalk') {
        fail(
            'CONFLICTING_OPTIONS',
            'innovations',
            "innovations 'studentT' needs a model with normal shocks, not 'RandomWalk'"
        );
    }
}
