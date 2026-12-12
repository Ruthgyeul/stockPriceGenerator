// The same API loaded through CommonJS.
// Run with: npm run build && node examples/commonjs.cjs
const { getStockPrices } = require('stockprice-generator');

const { data } = getStockPrices({ startPrice: 250, length: 5, dataType: 'int' });

console.log('integer prices:', data.join(', '));
