// Fixed values shared across the engine. Defaults that users can override live in
// ./defaults.ts instead; these are not options.

/** Calendar days in the year used to annualize drift and volatility. */
export const DAYS_PER_YEAR = 365;

/**
 * Largest pull-back applied when a price leaves its bounds, as a fraction of the
 * bounded range. The actual pull-back is a random share of this.
 */
export const BOUNDS_PULLBACK_FRACTION = 0.1;

/** Decimal places kept for `dataType: 'float'` when `decimals` is not set. */
export const FLOAT_DECIMALS = 2;

/** Most decimal places `decimals` accepts; doubles carry about 15 significant digits. */
export const MAX_DECIMALS = 12;

/** Largest `length` accepted, to keep a single call from exhausting memory. */
export const MAX_LENGTH = 10_000_000;

/** Largest delay setTimeout supports (2^31 - 1 ms); longer delays fire immediately. */
export const MAX_TIMER_DELAY = 2 ** 31 - 1;
