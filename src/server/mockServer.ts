import { createServer } from 'node:http';
import type { IncomingMessage, Server, ServerResponse } from 'node:http';
import type { PriceStreamOptions } from '../streams/iterators';
import { StockPriceOptionsError } from '../core/errors';
import { createPriceFeed } from './feed';
import type { PriceFeed } from './feed';
import { formatSseEvent, SSE_HEADERS } from './sse';
import { createWebSocketTransport } from './websocket';
import type { WebSocketTransport } from './websocket';

/** Options of {@link createMockPriceServer}. */
export interface MockPriceServerOptions {
    /**
     * Price options per symbol, such as `{ ACME: { startPrice: 100, interval: 1000 } }`.
     * Symbols use letters, digits, `.`, `_`, and `-`, up to 32 characters.
     */
    symbols: Readonly<Record<string, PriceStreamOptions>>;
    /**
     * Interface to listen on. The default accepts local connections only; use
     * `'0.0.0.0'` to expose the server to the network.
     * @defaultValue '127.0.0.1'
     */
    host?: string;
    /** Port to listen on; 0 picks a free one. @defaultValue 3030 */
    port?: number;
    /**
     * Adds CORS headers: `true` allows any origin, a string allows that origin only.
     * @defaultValue false
     */
    cors?: boolean | string;
    /** Most streaming clients connected at once; more get 503. @defaultValue 100 */
    maxClients?: number;
    /** Ticks kept per symbol for the history endpoint. @defaultValue 1000 */
    historyLength?: number;
    /** Milliseconds between keep-alive comments on idle SSE streams. @defaultValue 15000 */
    heartbeatInterval?: number;
    /**
     * Also serves `ws://.../symbols/:symbol/ws`, sending `{"type":"tick","data":{...}}`
     * messages. Needs the optional `ws` package; `listen` rejects without it.
     * @defaultValue false
     */
    websocket?: boolean;
    /** Called when generating a tick or writing to a client fails. */
    onError?: (error: unknown) => void;
}

/** A running or stopped mock price server. */
export interface MockPriceServer {
    /** The underlying Node.js server, for attaching extra handlers. */
    readonly server: Server;
    /** Starts the price feeds and listens; resolves with the base URL. */
    listen(): Promise<string>;
    /** Stops the feeds, ends every client connection, and closes the server. */
    close(): Promise<void>;
}

const DEFAULTS = {
    host: '127.0.0.1',
    port: 3030,
    maxClients: 100,
    historyLength: 1000,
    heartbeatInterval: 15_000
} as const;

const SYMBOL_PATTERN = /^[A-Za-z0-9._-]{1,32}$/;
const MAX_PORT = 65_535;

type JsonBody = { success: true; data: unknown } | { success: false; error: string };

function invalid(option: string, message: string): never {
    throw new StockPriceOptionsError('INVALID_VALUE', option, message);
}

function checkPositiveInteger(option: string, value: number | undefined): void {
    if (value !== undefined && (!Number.isInteger(value) || value < 1)) {
        invalid(option, `${option} must be a positive integer, got ${String(value)}`);
    }
}

function validateServerOptions(options: MockPriceServerOptions): void {
    const symbols = Object.keys(options.symbols);
    if (symbols.length === 0) invalid('symbols', 'symbols must name at least one symbol');
    for (const symbol of symbols) {
        if (!SYMBOL_PATTERN.test(symbol)) {
            invalid(
                'symbols',
                `symbol ${JSON.stringify(symbol)} must match ${String(SYMBOL_PATTERN)}`
            );
        }
    }
    const { port } = options;
    if (port !== undefined && (!Number.isInteger(port) || port < 0 || port > MAX_PORT)) {
        invalid('port', `port must be an integer from 0 to ${String(MAX_PORT)}`);
    }
    checkPositiveInteger('maxClients', options.maxClients);
    checkPositiveInteger('historyLength', options.historyLength);
    checkPositiveInteger('heartbeatInterval', options.heartbeatInterval);
}

function corsHeaders(cors: boolean | string | undefined): Record<string, string> {
    if (!cors) return {};
    return {
        'Access-Control-Allow-Origin': cors === true ? '*' : cors,
        'Access-Control-Allow-Methods': 'GET, OPTIONS',
        Vary: 'Origin'
    };
}

/** Splits `/symbols/ACME/stream` into `['symbols', 'ACME', 'stream']`. */
function pathSegments(request: IncomingMessage): { segments: string[]; query: URLSearchParams } {
    const url = new URL(request.url ?? '/', 'http://localhost');
    const segments = url.pathname
        .split('/')
        .filter(Boolean)
        .map((segment) => {
            try {
                return decodeURIComponent(segment);
            } catch {
                return segment;
            }
        });
    return { segments, query: url.searchParams };
}

function formatUrl(host: string, port: number): string {
    return `http://${host.includes(':') ? `[${host}]` : host}:${String(port)}`;
}

/**
 * Creates an HTTP server that streams simulated prices for front-end development and
 * tests. Every client of a symbol sees the same ticks. Endpoints (JSON bodies are
 * `{ success: true, data }` or `{ success: false, error }`):
 *
 * - `GET /symbols`: each symbol with its latest tick
 * - `GET /symbols/:symbol`: the latest tick
 * - `GET /symbols/:symbol/history?limit=100`: recent ticks, oldest first
 * - `GET /symbols/:symbol/stream`: server-sent `tick` events, starting with the latest
 * - `/symbols/:symbol/ws`: the same ticks over WebSocket, with `websocket: true`
 *
 * @throws StockPriceOptionsError when a server or symbol option is invalid.
 *
 * @example
 * ```ts
 * const mock = createMockPriceServer({ symbols: { ACME: { startPrice: 100, interval: 1000 } } });
 * const url = await mock.listen(); // http://127.0.0.1:3030
 * ```
 */
export function createMockPriceServer(options: MockPriceServerOptions): MockPriceServer {
    validateServerOptions(options);
    const settings = { ...DEFAULTS, ...stripUndefined(options) };
    const reportError =
        options.onError ??
        ((error: unknown) => {
            console.error('stockprice-generator: mock server error', error);
        });
    const feeds = new Map<string, PriceFeed>(
        Object.entries(options.symbols).map(([symbol, symbolOptions]) => [
            symbol,
            createPriceFeed({
                symbol,
                options: symbolOptions,
                historyLength: settings.historyLength,
                onError: reportError
            })
        ])
    );
    const cors = corsHeaders(options.cors);
    const streams = new Set<ServerResponse>();
    let clients = 0;
    let heartbeat: ReturnType<typeof setInterval> | undefined;
    let webSocket: WebSocketTransport | undefined;

    const hasCapacity = (): boolean => clients < settings.maxClients;
    const acquireClient = (): boolean => {
        if (!hasCapacity()) return false;
        clients += 1;
        return true;
    };
    const releaseClient = (): void => {
        clients -= 1;
    };

    const sendJson = (response: ServerResponse, status: number, body: JsonBody): void => {
        response.writeHead(status, {
            ...cors,
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
            'X-Content-Type-Options': 'nosniff'
        });
        response.end(JSON.stringify(body));
    };
    const fail = (response: ServerResponse, status: number, error: string): void => {
        sendJson(response, status, { success: false, error });
    };

    const streamSymbol = (
        feed: PriceFeed,
        request: IncomingMessage,
        response: ServerResponse
    ): void => {
        if (!acquireClient()) {
            fail(response, 503, 'Too many streaming clients');
            return;
        }
        streams.add(response);
        response.writeHead(200, { ...cors, ...SSE_HEADERS });
        const send = (tick: ReturnType<PriceFeed['latest']>): void => {
            response.write(formatSseEvent('tick', tick, tick.tick));
        };
        send(feed.latest());
        const unsubscribe = feed.subscribe(send);
        request.on('close', () => {
            unsubscribe();
            streams.delete(response);
            releaseClient();
        });
    };

    const sendHistory = (
        feed: PriceFeed,
        query: URLSearchParams,
        response: ServerResponse
    ): void => {
        const raw = query.get('limit');
        const limit = raw === null ? settings.historyLength : Number(raw);
        if (!Number.isInteger(limit) || limit < 1) {
            fail(response, 400, 'limit must be a positive integer');
            return;
        }
        sendJson(response, 200, { success: true, data: feed.history(limit) });
    };

    const handleRequest = (request: IncomingMessage, response: ServerResponse): void => {
        if (request.method === 'OPTIONS' && options.cors) {
            response.writeHead(204, cors).end();
            return;
        }
        if (request.method !== 'GET' && request.method !== 'HEAD') {
            response.setHeader('Allow', 'GET, HEAD');
            fail(response, 405, 'Method not allowed');
            return;
        }
        const { segments, query } = pathSegments(request);
        const [root, symbol, action] = segments;
        if (root !== 'symbols' || segments.length > 3) {
            fail(response, 404, 'Not found');
            return;
        }
        if (symbol === undefined) {
            const data = [...feeds.values()].map((feed) => feed.latest());
            sendJson(response, 200, { success: true, data });
            return;
        }
        const feed = feeds.get(symbol);
        if (!feed) {
            fail(response, 404, 'Unknown symbol');
            return;
        }
        if (action === undefined) sendJson(response, 200, { success: true, data: feed.latest() });
        else if (action === 'history') sendHistory(feed, query, response);
        else if (action === 'stream') streamSymbol(feed, request, response);
        else fail(response, 404, 'Not found');
    };

    const server = createServer((request, response) => {
        try {
            handleRequest(request, response);
        } catch (error) {
            reportError(error);
            if (!response.headersSent) fail(response, 500, 'Internal server error');
            else response.end();
        }
    });

    return {
        server,
        async listen() {
            if (options.websocket && !webSocket) {
                const transport = await createWebSocketTransport({
                    feedFor(request) {
                        const [root, symbol, action, ...rest] = pathSegments(request).segments;
                        const matches = root === 'symbols' && action === 'ws' && rest.length === 0;
                        return matches && symbol !== undefined ? feeds.get(symbol) : undefined;
                    },
                    hasCapacity,
                    acquireClient,
                    releaseClient
                });
                server.on('upgrade', transport.handleUpgrade);
                webSocket = transport;
            }
            return new Promise<string>((resolve, reject) => {
                server.once('error', reject);
                server.listen(settings.port, settings.host, () => {
                    server.off('error', reject);
                    for (const feed of feeds.values()) feed.start();
                    heartbeat = setInterval(() => {
                        for (const stream of streams) stream.write(': ping\n\n');
                    }, settings.heartbeatInterval);
                    const address = server.address();
                    const port =
                        typeof address === 'object' && address ? address.port : settings.port;
                    resolve(formatUrl(settings.host, port));
                });
            });
        },
        close() {
            clearInterval(heartbeat);
            webSocket?.close();
            for (const feed of feeds.values()) feed.stop();
            for (const stream of streams) stream.end();
            streams.clear();
            return new Promise((resolve, reject) => {
                if (!server.listening) {
                    resolve();
                    return;
                }
                server.close((error) => {
                    if (error) reject(error);
                    else resolve();
                });
                server.closeAllConnections();
            });
        }
    };
}

/** Drops keys set to `undefined` so they do not override defaults when spread. */
function stripUndefined<T extends object>(value: T): Partial<T> {
    return Object.fromEntries(
        Object.entries(value).filter(([, entry]) => entry !== undefined)
    ) as Partial<T>;
}
