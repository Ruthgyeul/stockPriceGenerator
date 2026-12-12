import { afterEach, describe, expect, it, vi } from 'vitest';
import WebSocket from 'ws';
import { createMockPriceServer } from '../../src/server';
import type { MockPriceServer, MockPriceServerOptions, SymbolTick } from '../../src/server';

let running: MockPriceServer | undefined;

async function start(overrides: Partial<MockPriceServerOptions> = {}): Promise<string> {
    running = createMockPriceServer({
        symbols: { ACME: { startPrice: 100, interval: 20, seed: 1 } },
        port: 0,
        websocket: true,
        ...overrides
    });
    return (await running.listen()).replace(/^http/, 'ws');
}

afterEach(async () => {
    await running?.close();
    running = undefined;
    vi.doUnmock('ws');
});

function receive(socket: WebSocket, count: number): Promise<{ type: string; data: SymbolTick }[]> {
    return new Promise((resolve, reject) => {
        const messages: { type: string; data: SymbolTick }[] = [];
        socket.on('error', reject);
        socket.on('message', (raw: Buffer) => {
            messages.push(JSON.parse(raw.toString()) as { type: string; data: SymbolTick });
            if (messages.length === count) resolve(messages);
        });
    });
}

function rejectedStatus(url: string): Promise<number> {
    return new Promise((resolve, reject) => {
        const socket = new WebSocket(url);
        socket.on('unexpected-response', (_request, response) => {
            resolve(response.statusCode ?? 0);
        });
        socket.on('open', () => {
            reject(new Error('connection was accepted'));
        });
        socket.on('error', () => undefined);
    });
}

describe('WebSocket transport', () => {
    it('sends the latest tick on connect and every tick after', async () => {
        const url = await start();
        const socket = new WebSocket(`${url}/symbols/ACME/ws`);
        const messages = await receive(socket, 3);
        socket.close();
        expect(messages.every((message) => message.type === 'tick')).toBe(true);
        expect(messages.map((message) => message.data.symbol)).toEqual(['ACME', 'ACME', 'ACME']);
        const ticks = messages.map((message) => message.data.tick);
        expect(ticks[2]).toBeGreaterThan(ticks[0] ?? 0);
    });

    it.each(['/symbols/NOPE/ws', '/symbols/ACME/stream', '/ws'])(
        'answers an upgrade on %s with 404',
        async (path) => {
            const url = await start();
            expect(await rejectedStatus(`${url}${path}`)).toBe(404);
        }
    );

    it('shares the client limit with SSE streams', async () => {
        const url = await start({ maxClients: 1 });
        const socket = new WebSocket(`${url}/symbols/ACME/ws`);
        await receive(socket, 1);
        expect(await rejectedStatus(`${url}/symbols/ACME/ws`)).toBe(503);
        const sse = await fetch(`${url.replace(/^ws/, 'http')}/symbols/ACME/stream`);
        expect(sse.status).toBe(503);
        socket.close();
        await vi.waitFor(async () => {
            const again = new WebSocket(`${url}/symbols/ACME/ws`);
            await receive(again, 1);
            again.close();
        });
    });

    it('closes open connections when the server closes', async () => {
        const url = await start();
        const socket = new WebSocket(`${url}/symbols/ACME/ws`);
        await receive(socket, 1);
        const closed = new Promise((resolve) => socket.on('close', resolve));
        await running?.close();
        await closed;
        expect(socket.readyState).toBe(WebSocket.CLOSED);
    });

    it('leaves upgrades unhandled without the websocket option', async () => {
        const url = await start({ websocket: false });
        const socket = new WebSocket(`${url}/symbols/ACME/ws`);
        await expect(
            new Promise((resolve, reject) => {
                socket.on('open', resolve);
                socket.on('error', reject);
            })
        ).rejects.toThrow();
    });

    it('explains how to install ws when it is missing', async () => {
        vi.resetModules();
        vi.doMock('ws', () => {
            throw new Error('Cannot find package ws');
        });
        const { createMockPriceServer: create } = await import('../../src/server');
        running = create({ symbols: { A: { startPrice: 1 } }, port: 0, websocket: true });
        await expect(running.listen()).rejects.toThrow(/npm install ws/);
    });
});
