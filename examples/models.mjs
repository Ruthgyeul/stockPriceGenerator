// Compare the price models with the same seed and parameters, and show reproducibility.
// Run with: npm run build && node examples/models.mjs
import { getStockPrices } from 'stockprice-generator';

const ALGORITHMS = ['RandomWalk', 'GBM', 'OU', 'JumpDiffusion'];
const common = { startPrice: 10000, length: 250, volatility: 0.3, drift: 0.05, seed: 2024 };

for (const algorithm of ALGORITHMS) {
    const { data, price } = getStockPrices({ ...common, algorithm, jumpIntensity: 10 });
    console.log(
        `${algorithm.padEnd(13)} final ${price.toFixed(2).padStart(9)}`,
        `range ${Math.min(...data).toFixed(2)} - ${Math.max(...data).toFixed(2)}`
    );
}

const first = getStockPrices(common).data;
const second = getStockPrices(common).data;
console.log(
    'same seed, same series:',
    first.every((price, index) => price === second[index])
);
