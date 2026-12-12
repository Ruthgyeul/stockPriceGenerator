import { afterEach, describe, expect, it, vi } from 'vitest';
import { StockPriceOptionsError } from '../../src';
import { createMockPriceServer } from '../../src/server';
import type { MockPriceServer, MockPriceServerOptions, SymbolTick } from '../../src/server';

const INTERVAL = 20;
let running: MockPriceServer | undefined;

async function start(overrides: Partial<MockPriceServerOptions> = {}): Promise<string> {
    running = createMockPriceServer({
        symbols: {
            ACME: { startPrice: 100, interval: INTERVAL, seed: 1 },
            BETA: { startPrice: 50, interval: INTERVAL, seed: 2 }
        },
        port: 0,
        ...overrides
    });
    return running.listen();
}

afterEach(async () => {
    await running?.close();
    running = undefined;
});

interface Json<T> {
    success: boolean;
    data?: T;
    error?: string;
}

async function getJson<T>(url: string, init?: RequestInit): Promise<[number, Json<T>]> {
    const response = await fetch(url, init);
    return [response.status, (await response.json()) as Json<T>];
}

/** Reads SSE `tick` events until `count` have arrived, then disconnects. */
async function readTicks(url: string, count: number): Promise<SymbolTick[]> {
    const controller = new AbortController();
    const response = await fetch(url, { signal: controller.signal });
    expect(response.headers.get('content-type')).toContain('text/event-stream');
    const reader = (response.body as ReadableStream<Uint8Array>)
        .pipeThrough(new TextDecoderStream())
        .getReader();
    const ticks: SymbolTick[] = [];
    let buffer = '';
    while (ticks.length < count) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += value;
        const events = buffer.split('\n\n');
        buffer = events.pop() ?? '';
        for (const event of events) {
            const data = event.split('\n').find((line) => line.startsWith('data: '));
            if (data) ticks.push(JSON.parse(data.slice('data: '.length)) as SymbolTick);
        }
    }
    controller.abort();
    return ticks.slice(0, count);
}

describe('createMockPriceServer', () => {
    it('listens on localhost and lists symbols with their latest ticks', async () => {
        const url = await start();
        expect(url).toMatch(/^http:\/\/127\.0\.0\.1:\d+$/);
        const [status, body] = await getJson<SymbolTick[]>(`${url}/symbols`);
        expect(status).toBe(200);
        expect(body.success).toBe(true);
        expect(body.data?.map((tick) => tick.symbol)).toEqual(['ACME', 'BETA']);
        expect(body.data?.[0]?.tick).toBeGreaterThanOrEqual(0);
    });

    it('streams the same ticks to every client of a symbol', async () => {
        const url = await start();
        const [first, second] = await Promise.all([
            readTicks(`${url}/symbols/ACME/stream`, 4),
            readTicks(`${url}/symbols/ACME/stream`, 4)
        ]);
        expect(first.every((tick) => tick.symbol === 'ACME')).toBe(true);
        const byTick = new Map(first.map((tick) => [tick.tick, tick.price]));
        const shared = second.filter((tick) => byTick.has(tick.tick));
        expect(shared.length).toBeGreaterThan(0);
        for (const tick of shared) expect(tick.price).toBe(byTick.get(tick.tick));
        // Ticks after the first arrive in order.
        const indexes = first.map((tick) => tick.tick);
        expect(indexes).toEqual([...indexes].sort((a, b) => a - b));
    });

    it('serves the latest tick and the recent history', async () => {
        const url = await start({ historyLength: 3 });
        await new Promise((resolve) => setTimeout(resolve, INTERVAL * 6));
        const [, latest] = await getJson<SymbolTick>(`${url}/symbols/BETA`);
        const [, history] = await getJson<SymbolTick[]>(`${url}/symbols/BETA/history`);
        expect(history.data).toHaveLength(3);
        expect(history.data?.at(-1)?.tick).toBeGreaterThanOrEqual(latest.data?.tick ?? 0);
        const [, limited] = await getJson<SymbolTick[]>(`${url}/symbols/BETA/history?limit=1`);
        expect(limited.data).toHaveLength(1);
    });

    it.each([
        ['/symbols/NOPE', 404, 'Unknown symbol'],
        ['/symbols/ACME/candles', 404, 'Not found'],
        ['/other', 404, 'Not found'],
        ['/symbols/ACME/history?limit=0', 400, 'limit must be a positive integer'],
        ['/symbols/ACME/history?limit=abc', 400, 'limit must be a positive integer']
    ])('answers %s with %i', async (path, status, error) => {
        const url = await start();
        expect(await getJson(`${url}${path}`)).toEqual([status, { success: false, error }]);
    });

    it('rejects methods other than GET', async () => {
        const url = await start();
        const response = await fetch(`${url}/symbols`, { method: 'POST' });
        expect(response.status).toBe(405);
        expect(response.headers.get('allow')).toBe('GET, HEAD');
    });

    it('adds CORS headers and answers preflight requests only when enabled', async () => {
        const url = await start({ cors: 'https://app.example' });
        const response = await fetch(`${url}/symbols`);
        expect(response.headers.get('access-control-allow-origin')).toBe('https://app.example');
        expect((await fetch(`${url}/symbols`, { method: 'OPTIONS' })).status).toBe(204);
        await running?.close();

        const closed = await start();
        expect(
            (await fetch(`${closed}/symbols`)).headers.get('access-control-allow-origin')
        ).toBeNull();
        expect((await fetch(`${closed}/symbols`, { method: 'OPTIONS' })).status).toBe(405);
    });

    it('allows any origin with cors: true', async () => {
        const url = await start({ cors: true });
        expect((await fetch(`${url}/symbols`)).headers.get('access-control-allow-origin')).toBe(
            '*'
        );
    });

    it('turns away streaming clients beyond maxClients', async () => {
        const url = await start({ maxClients: 1 });
        const controller = new AbortController();
        const open = await fetch(`${url}/symbols/ACME/stream`, { signal: controller.signal });
        expect(open.status).toBe(200);
        const [status, body] = await getJson(`${url}/symbols/ACME/stream`);
        expect(status).toBe(503);
        expect(body.error).toBe('Too many streaming clients');
        controller.abort();
    });

    it('sends keep-alive comments on idle streams', async () => {
        const url = await start({
            symbols: { SLOW: { startPrice: 10, interval: 60_000 } },
            heartbeatInterval: 10
        });
        const controller = new AbortController();
        const response = await fetch(`${url}/symbols/SLOW/stream`, { signal: controller.signal });
        const reader = (response.body as ReadableStream<Uint8Array>)
            .pipeThrough(new TextDecoderStream())
            .getReader();
        let received = '';
        while (!received.includes(': ping')) {
            const { value } = await reader.read();
            received += value ?? '';
        }
        controller.abort();
        expect(received).toContain('event: tick');
    });

    it('stops producing ticks once length is reached', async () => {
        const url = await start({
            symbols: { ONCE: { startPrice: 10, interval: 5, length: 3 } }
        });
        await new Promise((resolve) => setTimeout(resolve, 60));
        const [, history] = await getJson<SymbolTick[]>(`${url}/symbols/ONCE/history`);
        expect(history.data?.map((tick) => tick.tick)).toEqual([0, 1, 2]);
    });

    it('frees a client slot when a stream disconnects', async () => {
        const url = await start({ maxClients: 1 });
        await readTicks(`${url}/symbols/ACME/stream`, 1);
        await vi.waitFor(async () => {
            expect((await readTicks(`${url}/symbols/ACME/stream`, 1))[0]?.symbol).toBe('ACME');
        });
    });

    it('rejects listen when the port is taken', async () => {
        const url = await start();
        const port = Number(new URL(url).port);
        const other = createMockPriceServer({ symbols: { X: { startPrice: 1 } }, port });
        await expect(other.listen()).rejects.toThrow(/EADDRINUSE/);
        await other.close();
    });

    it.each<[Partial<MockPriceServerOptions>, string]>([
        [{ symbols: {} }, 'symbols'],
        [{ symbols: { 'bad symbol': { startPrice: 1 } } }, 'symbols'],
        [{ symbols: { A: { startPrice: -1 } } }, 'startPrice'],
        [{ port: 70_000 }, 'port'],
        [{ maxClients: 0 }, 'maxClients'],
        [{ historyLength: 1.5 }, 'historyLength'],
        [{ heartbeatInterval: -1 }, 'heartbeatInterval']
    ])('validates %o', (overrides, option) => {
        const create = () =>
            createMockPriceServer({ symbols: { A: { startPrice: 1 } }, ...overrides });
        expect(create).toThrow(StockPriceOptionsError);
        expect(create).toThrow(expect.objectContaining({ option }) as Error);
    });
});
