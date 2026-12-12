// Stream prices on a timer, pause and resume, then stop after a fixed number of ticks.
// Run with: npm run build && node examples/continuous.mjs
import { getContStockPrices } from 'stockprice-generator';

const TOTAL_TICKS = 6;
let ticks = 0;

const generator = getContStockPrices({
    startPrice: 10000,
    volatility: 0.3,
    interval: 200,
    seed: 7,
    onStart: () => console.log('started at', generator.getCurrentPrice()),
    onPrice: (price, previousPrice) => {
        ticks += 1;
        console.log(`tick ${ticks}: ${previousPrice} -> ${price}`);

        if (ticks === TOTAL_TICKS / 2) {
            generator.pause();
            console.log('paused');
            setTimeout(() => {
                console.log('continued');
                generator.continue();
            }, 500);
        }
        if (ticks === TOTAL_TICKS) {
            generator.stop();
        }
    },
    onStop: () => console.log('stopped at', generator.getCurrentPrice()),
    onError: (error) => console.error('failed to generate a price:', error.message)
});

generator.start();
