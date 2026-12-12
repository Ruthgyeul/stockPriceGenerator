/**
 * Why an option was rejected.
 *
 * - `INVALID_NUMBER`: not a finite number
 * - `OUT_OF_RANGE`: a number outside its allowed range
 * - `NOT_AN_INTEGER`: a fractional number where an integer is required
 * - `INVALID_VALUE`: not one of the allowed values, or the wrong type
 * - `CONFLICTING_OPTIONS`: valid on its own but inconsistent with another option
 */
export type StockPriceOptionsErrorCode =
    'INVALID_NUMBER' | 'OUT_OF_RANGE' | 'NOT_AN_INTEGER' | 'INVALID_VALUE' | 'CONFLICTING_OPTIONS';

/**
 * Thrown when options passed to the package are invalid. `option` names the offending
 * option and `code` says why, so callers can handle errors without parsing messages.
 *
 * @example
 * ```ts
 * try {
 *     getStockPrices({ startPrice: -1 });
 * } catch (error) {
 *     if (error instanceof StockPriceOptionsError && error.option === 'startPrice') {
 *         // ...
 *     }
 * }
 * ```
 */
export class StockPriceOptionsError extends Error {
    /** Why the option was rejected. */
    readonly code: StockPriceOptionsErrorCode;
    /** Name of the offending option. */
    readonly option: string;

    constructor(code: StockPriceOptionsErrorCode, option: string, message: string) {
        super(message);
        this.name = 'StockPriceOptionsError';
        this.code = code;
        this.option = option;
    }
}
