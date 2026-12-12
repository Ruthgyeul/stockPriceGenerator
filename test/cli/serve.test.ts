import { describe, expect, it } from 'vitest';
import { runCli } from '../../src/cli/cli';

interface Session {
    done: Promise<number>;
    stop: () => void;
    output: () => string;
    errors: () => string;
}

function serve(...args: string[]): Session {
    let stdout = '';
    let stderr = '';
    const controller = new AbortController();
    const done = runCli(['serve', ...args], {
        stdout: (text) => {
            stdout += text;
        },
        stderr: (text) => {
            stderr += text;
        },
        signal: controller.signal
    });
    return {
        done,
        stop: () => {
            controller.abort();
        },
        output: () => stdout,
        errors: () => stderr
    };
}

async function waitForUrl(session: Session): Promise<string> {
    for (;;) {
        const match = /at (http:\/\/\S+)/.exec(session.output());
        if (match?.[1]) return match[1];
        if (session.errors()) throw new Error(session.errors());
        await new Promise((resolve) => setTimeout(resolve, 5));
    }
}

describe('serve command', () => {
    it('serves every symbol until stopped', async () => {
        const session = serve(
            '--symbol',
            'ACME=100',
            '--symbol',
            'BETA=50',
            '--port',
            '0',
            '--interval',
            '50',
            '--seed',
            '1',
            '--cors'
        );
        const url = await waitForUrl(session);
        expect(session.output()).toContain('Serving ACME, BETA at');
        const response = await fetch(`${url}/symbols`);
        expect(response.headers.get('access-control-allow-origin')).toBe('*');
        const body = (await response.json()) as { data: { symbol: string; price: number }[] };
        expect(body.data.map((tick) => [tick.symbol, tick.price])).toEqual([
            ['ACME', 100],
            ['BETA', 50]
        ]);
        session.stop();
        expect(await session.done).toBe(0);
        await expect(fetch(`${url}/symbols`)).rejects.toThrow();
    });

    it('restricts CORS to one origin with --cors-origin', async () => {
        const session = serve('--symbol', 'A=1', '--port', '0', '--cors-origin', 'https://x.dev');
        const url = await waitForUrl(session);
        const response = await fetch(`${url}/symbols`);
        expect(response.headers.get('access-control-allow-origin')).toBe('https://x.dev');
        session.stop();
        await session.done;
    });

    it('returns at once when already aborted', async () => {
        const controller = new AbortController();
        controller.abort();
        const code = await runCli(['serve', '--symbol', 'A=1', '--port', '0'], {
            stdout: () => undefined,
            stderr: () => undefined,
            signal: controller.signal
        });
        expect(code).toBe(0);
    });

    it.each([
        [[], /at least one --symbol/],
        [['--symbol', 'ACME'], /SYMBOL=PRICE/],
        [['--symbol', '=5'], /SYMBOL=PRICE/],
        [['--symbol', 'ACME=x'], /--symbol expects a number/],
        [['--symbol', 'A=1', '--port', '99999'], /port/],
        [['--symbol', 'A=1', '--interval', 'soon'], /--interval expects a number/]
    ])('reports %j as a usage error', async (args, message) => {
        const session = serve(...args);
        expect(await session.done).toBe(2);
        expect(session.errors()).toMatch(message);
    });

    it('exits with 1 when the server cannot listen', async () => {
        const first = serve('--symbol', 'A=1', '--port', '0');
        const port = new URL(await waitForUrl(first)).port;
        const second = serve('--symbol', 'A=1', '--port', port);
        expect(await second.done).toBe(1);
        expect(second.errors()).toMatch(/EADDRINUSE/);
        first.stop();
        await first.done;
    });

    it('prints its help', async () => {
        const session = serve('--help');
        expect(await session.done).toBe(0);
        expect(session.output()).toContain('--symbol <SYMBOL=PRICE>');
    });
});
