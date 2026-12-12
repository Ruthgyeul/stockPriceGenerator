import type { PriceTick } from '../types/tick';
import { streamPrices } from './iterators';
import type { PriceStreamOptions } from './iterators';

/**
 * Streams prices in real time as a WHATWG `ReadableStream`, for `fetch` responses,
 * server-sent events, or piping through transform streams. Ticks are produced only
 * when read, and cancelling the stream stops the timer.
 *
 * @throws StockPriceOptionsError when an option is invalid (on the call).
 *
 * @example
 * ```ts
 * const reader = createPriceStream({ startPrice: 100, interval: 1000 }).getReader();
 * const { value } = await reader.read();
 * ```
 */
export function createPriceStream(options: PriceStreamOptions): ReadableStream<PriceTick> {
    const ticks = streamPrices(options);
    return new ReadableStream<PriceTick>(
        {
            async pull(controller) {
                const { value, done } = await ticks.next();
                if (done) controller.close();
                else controller.enqueue(value);
            },
            async cancel() {
                await ticks.return(undefined);
            }
        },
        // Do not read ahead: each tick is generated when the consumer asks for it.
        { highWaterMark: 0 }
    );
}
