// Consume prices as iterators and as a web ReadableStream.
// Run with: npm run build && node examples/streams.mjs
import { createPriceStream, iteratePrices, streamPrices } from 'stockprice-generator';

// Synchronous: the same prices as getStockPrices for the seed.
for (const { tick, price, changePercent } of iteratePrices({
    startPrice: 100,
    length: 3,
    seed: 1
})) {
    console.log(`iterate #${tick}: ${price} (${changePercent.toFixed(2)}%)`);
}

// Asynchronous: one tick every 100 ms; break to stop.
for await (const { tick, price } of streamPrices({ startPrice: 100, seed: 1, interval: 100 })) {
    console.log(`stream #${tick}: ${price}`);
    if (tick === 2) break;
}

// Web stream: read three ticks, then cancel to stop the timer.
const reader = createPriceStream({ startPrice: 100, seed: 1, interval: 100 }).getReader();
for (let i = 0; i < 3; i++) {
    const { value } = await reader.read();
    console.log(`readable #${value.tick}: ${value.price}`);
}
await reader.cancel();
