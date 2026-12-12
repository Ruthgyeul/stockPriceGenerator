// Put prices on a trading calendar: hourly bars inside Seoul trading hours.
// Run with: npm run build && node examples/calendar.mjs
import { getStockPrices } from 'stockprice-generator';

const { data, timestamps } = getStockPrices({
    startPrice: 10000,
    length: 10,
    seed: 3,
    timeframe: '1h',
    startDate: '2026-01-02T09:00:00+09:00',
    timeZone: 'Asia/Seoul',
    tradingHours: { open: '09:00', close: '15:30' },
    skipWeekends: true
});

const seoulTime = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Seoul',
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit'
});

data.forEach((price, i) => {
    console.log(`${seoulTime.format(timestamps[i])}  ${price}`);
});
