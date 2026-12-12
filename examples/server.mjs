// Run the mock price server, read it over HTTP and server-sent events, then stop it.
// Run with: npm run build && node examples/server.mjs
import { createMockPriceServer } from 'stockprice-generator/server';

const server = createMockPriceServer({
    symbols: {
        ACME: { startPrice: 100, interval: 100, algorithm: 'GBM', seed: 1 },
        BETA: { startPrice: 50, interval: 100, scenario: 'volatile', seed: 2 }
    },
    port: 0 // any free port
});
const url = await server.listen();
console.log(`listening at ${url}`);

const symbols = await (await fetch(`${url}/symbols`)).json();
console.log('symbols:', symbols.data.map(({ symbol, price }) => `${symbol} ${price}`).join(', '));

// Read three events from the stream, then disconnect.
const controller = new AbortController();
const response = await fetch(`${url}/symbols/ACME/stream`, { signal: controller.signal });
const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
let buffer = '';
let events = 0;
while (events < 3) {
    const { value } = await reader.read();
    buffer += value;
    const parts = buffer.split('\n\n');
    buffer = parts.pop();
    for (const part of parts) {
        const data = part.split('\n').find((line) => line.startsWith('data: '));
        if (!data) continue;
        const tick = JSON.parse(data.slice('data: '.length));
        console.log(`event: ${tick.symbol} #${tick.tick} ${tick.price}`);
        events += 1;
    }
}
controller.abort();

await server.close();
console.log('closed');
