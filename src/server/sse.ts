import type { PriceTick } from '../types/tick';
import type { PriceStreamOptions } from '../streams/iterators';
import { createPriceStream } from '../streams/readable';

/** Headers every server-sent events response needs. */
export const SSE_HEADERS: Readonly<Record<string, string>> = {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    // Stops nginx and similar proxies from buffering the stream.
    'X-Accel-Buffering': 'no'
};

/**
 * Formats one server-sent event. `data` is sent as JSON on a single line, so it can
 * never break the event framing.
 */
export function formatSseEvent(event: string, data: unknown, id?: string | number): string {
    if (/[\r\n]/.test(event)) {
        throw new TypeError('SSE event names must not contain line breaks');
    }
    const idLine = id === undefined ? '' : `id: ${String(id).replace(/[\r\n]/g, '')}\n`;
    return `${idLine}event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

/** Options of {@link createSseResponse}. */
export interface SseResponseOptions {
    /** Name of each event. @defaultValue 'tick' */
    event?: string;
    /** Extra headers, such as CORS headers; SSE headers cannot be overridden. */
    headers?: Readonly<Record<string, string>>;
}

/**
 * Streams prices as a fetch `Response` of server-sent events: one `tick` event per
 * price, with the tick index as the event id. Works in any runtime with the Fetch API,
 * such as Next.js route handlers, Bun, Deno, and Cloudflare Workers. The ticks stop
 * when the client disconnects.
 *
 * @throws StockPriceOptionsError when an option is invalid.
 *
 * @example
 * ```ts
 * // app/api/price/route.ts
 * export function GET() {
 *     return createSseResponse({ startPrice: 100, interval: 1000 });
 * }
 * ```
 */
export function createSseResponse(
    options: PriceStreamOptions,
    { event = 'tick', headers = {} }: SseResponseOptions = {}
): Response {
    const encoder = new TextEncoder();
    const body = createPriceStream(options).pipeThrough(
        new TransformStream<PriceTick, Uint8Array>({
            transform(tick, controller) {
                controller.enqueue(encoder.encode(formatSseEvent(event, tick, tick.tick)));
            }
        })
    );
    return new Response(body, { headers: { ...headers, ...SSE_HEADERS } });
}
