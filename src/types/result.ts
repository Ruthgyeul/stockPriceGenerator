/** Result of {@link getStockPrices}. */
export interface StockPriceResult {
    /** Every generated price, starting with the start price. */
    data: number[];
    /** The last price of the series. */
    price: number;
    /** The price before the last one, or `undefined` when only one price was generated. */
    previousPrice?: number;
    /**
     * Epoch milliseconds of each price in `data`, present when `startDate` is set.
     */
    timestamps?: number[];
}
