// Bounds, step-size rounding, and delisting.
// Run with: npm run build && node examples/constraints.mjs
import { getStockPrices } from 'stockprice-generator';

const bounded = getStockPrices({
    startPrice: 10000,
    length: 250,
    volatility: 0.8,
    min: 9000,
    max: 11000,
    step: 50,
    dataType: 'int',
    seed: 1
});
console.log(
    'bounded:',
    `min ${Math.min(...bounded.data)}, max ${Math.max(...bounded.data)},`,
    `all on the 50 grid: ${bounded.data.every((price) => price % 50 === 0)}`
);

const delisted = getStockPrices({
    startPrice: 100,
    length: 365,
    algorithm: 'GBM',
    drift: -20,
    volatility: 2,
    delisting: true,
    seed: 1
});
const delistedAt = delisted.data.indexOf(0);
console.log(
    'delisting:',
    delistedAt === -1
        ? 'not delisted'
        : `delisted on step ${delistedAt}, final price ${delisted.price}`
);
