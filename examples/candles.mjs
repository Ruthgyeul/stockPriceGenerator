// Generate OHLCV candles with KRX tick sizes and a daily price limit.
// Run with: npm run build && node examples/candles.mjs
import { getCandles } from 'stockprice-generator';

const { candles } = getCandles({
    startPrice: 72000,
    length: 5,
    seed: 7,
    startDate: '2026-01-05',
    skipWeekends: true,
    tickSize: 'KRX',
    dailyPriceLimit: 0.3,
    scenario: 'volatile'
});

for (const { timestamp, open, high, low, close, volume } of candles) {
    const date = new Date(timestamp).toISOString().slice(0, 10);
    console.log(`${date}  O ${open}  H ${high}  L ${low}  C ${close}  V ${volume}`);
}
