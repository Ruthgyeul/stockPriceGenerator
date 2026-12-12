/** One generated price with its change from the price before it. */
export interface PriceTick {
    /** The price. */
    price: number;
    /** The price before this one, or `undefined` for the start price. */
    previousPrice: number | undefined;
    /** `price - previousPrice`, rounded to the output decimals; 0 for the start price. */
    change: number;
    /** Change as a percentage of the previous price; 0 when there is none or it is 0. */
    changePercent: number;
    /**
     * Epoch milliseconds: the calendar time when `startDate` is set, otherwise the
     * wall-clock time for real-time sources. Absent for synchronous iteration without
     * `startDate`.
     */
    timestamp?: number;
    /** Index of the price: 0 for the start price, then 1, 2, ... */
    tick: number;
}
