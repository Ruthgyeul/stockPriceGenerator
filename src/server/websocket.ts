import type { IncomingMessage } from 'node:http';
import type { Duplex } from 'node:stream';
import type { SymbolTick } from './feed';

/** What the mock server lets a WebSocket connection do. */
export interface WebSocketHost {
    /** Feed of the symbol a path such as `/symbols/ACME/ws` asks for, if any. */
    feedFor(request: IncomingMessage): WebSocketFeed | undefined;
    /** Whether another streaming client fits under the server's limit. */
    hasCapacity(): boolean;
    /** Reserves a client slot; false when the server is full. */
    acquireClient(): boolean;
    releaseClient(): void;
}

export interface WebSocketFeed {
    latest(): SymbolTick;
    subscribe(listener: (tick: SymbolTick) => void): () => void;
}

/** Handles upgrade requests; `close` ends every WebSocket connection. */
export interface WebSocketTransport {
    handleUpgrade: (request: IncomingMessage, socket: Duplex, head: Buffer) => void;
    close: () => void;
}

// Clients only receive; anything larger than this from them is a protocol error.
const MAX_CLIENT_PAYLOAD_BYTES = 1024;

// WebSocket close code 1013: the server is overloaded, try again later.
const TRY_AGAIN_LATER = 1013;

function rejectUpgrade(socket: Duplex, status: string): void {
    socket.end(`HTTP/1.1 ${status}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`);
}

async function loadWs(): Promise<typeof import('ws')> {
    try {
        return await import('ws');
    } catch (error) {
        throw new Error("The WebSocket transport needs the 'ws' package: run `npm install ws`", {
            cause: error
        });
    }
}

/**
 * Creates the WebSocket transport. `ws` is an optional peer dependency, loaded only
 * here so the SSE server works without it. Each message is
 * `{"type":"tick","data":{...}}`, starting with the latest tick on connect.
 */
export async function createWebSocketTransport(host: WebSocketHost): Promise<WebSocketTransport> {
    const { WebSocketServer } = await loadWs();
    const wss = new WebSocketServer({ noServer: true, maxPayload: MAX_CLIENT_PAYLOAD_BYTES });

    return {
        handleUpgrade: (request, socket, head) => {
            const feed = host.feedFor(request);
            if (!feed) {
                rejectUpgrade(socket, '404 Not Found');
                return;
            }
            if (!host.hasCapacity()) {
                rejectUpgrade(socket, '503 Service Unavailable');
                return;
            }
            // The slot is reserved only once the handshake succeeds, so a failed
            // handshake (which never calls back) cannot leak it.
            wss.handleUpgrade(request, socket, head, (client) => {
                if (!host.acquireClient()) {
                    client.close(TRY_AGAIN_LATER, 'Too many clients');
                    return;
                }
                const send = (tick: SymbolTick): void => {
                    client.send(JSON.stringify({ type: 'tick', data: tick }));
                };
                send(feed.latest());
                const unsubscribe = feed.subscribe(send);
                client.on('close', () => {
                    unsubscribe();
                    host.releaseClient();
                });
                client.on('error', () => {
                    client.terminate();
                });
            });
        },
        close: () => {
            for (const client of wss.clients) client.terminate();
            wss.close();
        }
    };
}
