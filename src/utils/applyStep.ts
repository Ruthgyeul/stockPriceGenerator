export interface PriceBounds {
    min: number;
    max: number;
}

// Tolerance for float division when locating the step multiples at the bounds,
// e.g. 100.3 / 0.1 evaluates to 1002.9999999999999 rather than 1003.
const STEP_EPSILON = 1e-9;

function nearestMultiple(price: number, step: number): number {
    return Math.round(price / step) * step;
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

    const lowest = Math.ceil(bounds.min / step - STEP_EPSILON) * step;
    const highest = Math.floor(bounds.max / step + STEP_EPSILON) * step;
    if (lowest > highest) {
        return price;
    }

    return Math.min(Math.max(stepped, lowest), highest);
}
