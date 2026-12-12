import type { Algorithm } from '../models/registry';

export type { Algorithm };

export type DataType = 'float' | 'int';

export interface StockPriceOptions {
    startPrice: number; // Initial stock price
    length?: number; // Length of the generated data
    volatility?: number; // Volatility of the stock price
    drift?: number; // Drift of the stock price
    seed?: number; // Seed for random number generation
    min?: number; // Minimum stock price
    max?: number; // Maximum stock price
    delisting?: boolean; // Keep stock price to 0 if it reaches 0
    step?: number; // Step size for the generated data
    dataType?: DataType; // Type of data to generate (float or int)
    algorithm?: Algorithm; // Algorithm to use for generating stock prices
    longTermMean?: number; // OU only: level the price reverts toward (defaults to startPrice)
    reversionSpeed?: number; // OU only: how fast the price pulls back toward longTermMean
    jumpIntensity?: number; // JumpDiffusion only: expected number of jumps per year
    jumpMean?: number; // JumpDiffusion only: mean log-size of a jump
    jumpVolatility?: number; // JumpDiffusion only: volatility of the jump log-size
    interval?: number; // Interval for generating stock prices (in milliseconds)
    onStart?: () => void; // Callback for when the generator starts
    onPrice?: (price: number, previousPrice: number | null) => void; // Callback for each generated price
    onStop?: () => void; // Callback for when the generator stops
    onComplete?: () => void; // Callback for when the generator completes
    onError?: (error: Error) => void; // Callback for errors
}
