// Generate series with different models and events, then measure them.
// Run with: npm run build && node examples/analysis.mjs
import { getCandles, getStockPrices, maxDrawdown, realizedVolatility } from 'stockprice-generator';
import { toApexCandleSeries, toLightweightLineData } from 'stockprice-generator/adapters';

const base = { startPrice: 100, length: 2000, volatility: 0.3, drift: 0, decimals: 6, seed: 3 };

for (const options of [
    { algorithm: 'GBM' },
    { algorithm: 'GBM', innovations: 'studentT', degreesOfFreedom: 3 },
    { algorithm: 'GARCH', garchAlpha: 0.15, garchBeta: 0.8 }
]) {
    const { data } = getStockPrices({ ...base, ...options });
    const { drawdown } = maxDrawdown(data);
    console.log(
        `${JSON.stringify(options)}: volatility ${realizedVolatility(data).toFixed(3)}, ` +
            `max drawdown ${(drawdown * 100).toFixed(1)}%`
    );
}

// A -25% earnings shock at index 50, then a two-day halt.
const shocked = getStockPrices({
    startPrice: 100,
    length: 60,
    seed: 3,
    events: [
        { type: 'shock', at: 50, change: -0.25 },
        { type: 'halt', at: 51, duration: 2 }
    ]
});
console.log('around the shock:', shocked.data.slice(48, 55));

// A custom model: GBM that is twice as volatile below 90.
const custom = getStockPrices({
    startPrice: 100,
    length: 250,
    seed: 3,
    algorithm: (price, { dt, drift, volatility, shock }) => {
        const sigma = price < 90 ? volatility * 2 : volatility;
        return price * Math.exp((drift - 0.5 * sigma ** 2) * dt + sigma * Math.sqrt(dt) * shock());
    }
});
console.log('custom model last price:', custom.price);

// Chart-ready data.
const dated = getStockPrices({ startPrice: 100, length: 3, seed: 3, startDate: '2026-01-05' });
console.log('lightweight-charts line:', toLightweightLineData(dated));
const { candles } = getCandles({ startPrice: 100, length: 2, seed: 3, startDate: '2026-01-05' });
console.log('ApexCharts candles:', JSON.stringify(toApexCandleSeries(candles)));
