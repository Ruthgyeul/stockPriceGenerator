export interface StockPriceGenerator {
    start: () => void; // Start generating stock prices
    pause: () => void; // Pause generating stock prices
    continue: () => void; // Continue generating stock prices
    stop: () => void; // Stop generating stock prices
    getCurrentPrice: () => number; // Get the current stock price
    getPreviousPrice: () => number | null; // Get the price before the current one
}
