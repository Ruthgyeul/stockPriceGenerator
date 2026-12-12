export interface StockPriceResult {
    data: number[]; // Array of generated stock prices
    price: number; // Current stock price
    previousPrice?: number; // Price before the current one (undefined if only one price was generated)
}
