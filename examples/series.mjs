// Generate a whole price series at once.
// Run with: npm run build && node examples/series.mjs
import { getStockPrices } from 'stockprice-generator';

const result = getStockPrices({
    startPrice: 10000,
    length: 10,
    volatility: 0.2,
    drift: 0.05,
    algorithm: 'GBM'
});

console.log('prices:', result.data.join(', '));
console.log('last price:', result.price);
console.log('previous price:', result.previousPrice);
