// Fixed values shared across the engine. Defaults that users can override live in
// ./defaults.ts instead; these are not options.

/** Calendar days in the year used to annualize drift and volatility. */
export const DAYS_PER_YEAR = 365;

/** Length of one generated step, in years: one day. */
export const STEP_IN_YEARS = 1 / DAYS_PER_YEAR;

/**
 * Largest pull-back applied when a price leaves its bounds, as a fraction of the
 * bounded range. The actual pull-back is a random share of this.
 */
export const BOUNDS_PULLBACK_FRACTION = 0.1;

/** Decimal places kept for `dataType: 'float'`. */
export const FLOAT_DECIMALS = 2;

/** Largest `length` accepted, to keep a single call from exhausting memory. */
export const MAX_LENGTH = 10_000_000;

/** Largest delay setTimeout supports (2^31 - 1 ms); longer delays fire immediately. */
export const MAX_TIMER_DELAY = 2 ** 31 - 1;
