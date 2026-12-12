import { describe, expect, it } from 'vitest';
import { getCandles, getStockPrices } from '../../src';
import { runCli } from '../../src/cli/cli';

async function run(...args: string[]): Promise<{ code: number; stdout: string; stderr: string }> {
    let stdout = '';
    let stderr = '';
    const code = await runCli(args, {
        stdout: (text) => {
            stdout += text;
        },
        stderr: (text) => {
            stderr += text;
        }
    });
    return { code, stdout, stderr };
}

describe('generate command', () => {
    it('prints the same series as getStockPrices as JSON by default', async () => {
        const { code, stdout } = await run(
            'generate',
            '--start-price',
            '100',
            '--length',
            '5',
            '--seed',
            '3',
            '--algorithm',
            'GBM',
            '--volatility',
            '0.4'
        );
        expect(code).toBe(0);
        const expected = getStockPrices({
            startPrice: 100,
            length: 5,
            seed: 3,
            algorithm: 'GBM',
            volatility: 0.4
        });
        expect(JSON.parse(stdout)).toEqual(expected);
    });

    it('prints one JSON object per line with ndjson', async () => {
        const { stdout } = await run(
            'generate',
            '--start-price',
            '10',
            '--length',
            '3',
            '--format',
            'ndjson'
        );
        const rows = stdout
            .trimEnd()
            .split('\n')
            .map((line) => JSON.parse(line) as unknown);
        expect(rows).toHaveLength(3);
        expect(rows[0]).toEqual({ index: 0, price: 10 });
    });

    it('prints CSV with ISO dates when a start date is set', async () => {
        const { stdout } = await run(
            'generate',
            '--start-price',
            '10',
            '--length',
            '2',
            '--start-date',
            '2026-01-05',
            '--format',
            'csv'
        );
        const [header, first] = stdout.split('\n');
        expect(header).toBe('index,date,price');
        expect(first).toBe('0,2026-01-05T00:00:00.000Z,10');
        const plain = await run(
            'generate',
            '--start-price',
            '10',
            '--length',
            '1',
            '--format',
            'csv'
        );
        expect(plain.stdout).toBe('index,price\n0,10\n');
    });

    it('prints candles in every format', async () => {
        const args = [
            'generate',
            '--start-price',
            '50',
            '--length',
            '3',
            '--seed',
            '5',
            '--candles'
        ];
        const expected = getCandles({ startPrice: 50, length: 3, seed: 5 });
        expect(JSON.parse((await run(...args)).stdout)).toEqual(expected);

        const ndjson = (await run(...args, '--format', 'ndjson')).stdout.trimEnd().split('\n');
        expect(ndjson.map((line) => JSON.parse(line) as unknown)).toEqual(expected.candles);

        const csv = (await run(...args, '--format', 'csv')).stdout.split('\n');
        expect(csv[0]).toBe('index,open,high,low,close,volume');
        const first = expected.candles[0]!;
        expect(csv[1]).toBe(
            [0, first.open, first.high, first.low, first.close, first.volume].join(',')
        );

        const dated = await run(...args, '--start-date', '2026-01-05', '--format', 'csv');
        expect(dated.stdout.split('\n')[0]).toBe('index,date,open,high,low,close,volume');
    });

    it('passes candle and market options through', async () => {
        const { stdout } = await run(
            'generate',
            '--start-price',
            '1000',
            '--length',
            '4',
            '--candles',
            '--sub-steps',
            '5',
            '--base-volume',
            '10',
            '--tick-size',
            'KRX',
            '--seed',
            '1'
        );
        expect(JSON.parse(stdout)).toEqual(
            getCandles({
                startPrice: 1000,
                length: 4,
                subSteps: 5,
                baseVolume: 10,
                tickSize: 'KRX',
                seed: 1
            })
        );
        const numericTick = await run(
            'generate',
            '--start-price',
            '100',
            '--tick-size',
            '5',
            '--length',
            '3'
        );
        for (const price of (JSON.parse(numericTick.stdout) as { data: number[] }).data) {
            expect(price % 5).toBe(0);
        }
    });

    it.each([
        [['generate', '--length', '3'], /--start-price is required/],
        [['generate', '--start-price', 'abc'], /--start-price expects a number/],
        [['generate', '--start-price', ''], /--start-price expects a number/],
        [['generate', '--start-price', '10', '--format', 'xml'], /--format must be one of/],
        [['generate', '--start-price=-1'], /startPrice/],
        [['generate', '--start-price', '10', '--algorithm', 'Nope'], /algorithm/],
        [['generate', '--start-price', '10', '--unknown', '1'], /Unknown option/],
        [['generate', 'extra'], /positional/],
        [['nope'], /unknown command "nope"/]
    ])('reports %j as a usage error', async (args, message) => {
        const { code, stdout, stderr } = await run(...args);
        expect(code).toBe(2);
        expect(stdout).toBe('');
        expect(stderr).toMatch(message);
        expect(stderr).toContain("Run 'stockprice-generator --help' for usage.");
    });

    it('prints help and the version', async () => {
        expect((await run()).stdout).toContain('Commands:');
        expect((await run('--help')).stdout).toContain('generate');
        expect((await run('generate', '--help')).stdout).toContain('--start-price <n>');
        expect((await run('--version')).stdout).toMatch(/^\d+\.\d+\.\d+\n$/);
    });
});
