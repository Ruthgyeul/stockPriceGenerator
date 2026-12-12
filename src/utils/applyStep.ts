export interface PriceBounds {
    min: number;
    max: number;
}

// Tolerance for float division when locating the step multiples at the bounds,
// e.g. 100.3 / 0.1 evaluates to 1002.9999999999999 rather than 1003.
const STEP_EPSILON = 1e-9;

// Number.prototype.toFixed accepts at most 100 fraction digits.
const MAX_FRACTION_DIGITS = 100;

/** Counts the decimal places of a number, e.g. 0.05 -> 2, 1e-7 -> 7, 500 -> 0. */
export function decimalPlaces(value: number): number {
    const [mantissa = '', exponent = '0'] = value.toString().split('e');
    const fractionDigits = mantissa.split('.')[1]?.length ?? 0;
    return Math.min(Math.max(0, fractionDigits - Number(exponent)), MAX_FRACTION_DIGITS);
}

// Multiplying back by a fractional step leaves binary float noise
// (1008 * 0.1 = 100.80000000000001), so multiples are rounded to the step's own precision.
function toStepPrecision(value: number, step: number): number {
    return Number(value.toFixed(decimalPlaces(step)));
}

function nearestMultiple(price: number, step: number): number {
    return toStepPrecision(Math.round(price / step) * step, step);
}

/**
 * Rounds a price to the nearest multiple of `step`.
 *
 * When `bounds` is given, the result is kept on the step grid inside [min, max]:
 * a price that would round past a bound moves to the closest multiple inside it.
 * If no multiple of `step` lies within the bounds, the price is returned unchanged,
 * since staying within the bounds takes priority over the step size.
 */
export function applyStep(price: number, step: number, bounds?: PriceBounds): number {
    const stepped = nearestMultiple(price, step);
    if (!bounds) {
        return stepped;
    }

    const lowest = toStepPrecision(Math.ceil(bounds.min / step - STEP_EPSILON) * step, step);
    const highest = toStepPrecision(Math.floor(bounds.max / step + STEP_EPSILON) * step, step);
    if (lowest > highest) {
        return price;
    }

    return Math.min(Math.max(stepped, lowest), highest);
}
