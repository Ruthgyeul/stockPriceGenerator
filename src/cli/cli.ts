import { parseArgs } from 'node:util';
import type { ParseArgsOptionsConfig } from 'node:util';
import { getStockPrices } from '../core/series';
import { getCandles } from '../candles/candles';
import { StockPriceOptionsError } from '../core/errors';
import type { StockPriceOptions } from '../types/options';
import type { CandleOptions } from '../types/candle';
import type { PriceStreamOptions } from '../streams/iterators';
import { createMockPriceServer } from '../server/mockServer';
import type { MockPriceServerOptions } from '../server/mockServer';
import { formatCandles, formatSeries, isOutputFormat, OUTPUT_FORMATS } from './format';
import {
    CliUsageError,
    describeFlags,
    flagDefinitions,
    MODEL_FLAGS,
    optionsFromFlags,
    parseNumber
} from './options';

/** Where the CLI writes, and how `serve` learns it should stop. */
export interface CliIo {
    stdout: (text: string) => void;
    stderr: (text: string) => void;
    /** Aborting it stops `serve`; the binary wires it to SIGINT and SIGTERM. */
    signal?: AbortSignal;
}

const NAME = 'stockprice-generator';

const GENERATE_HELP = `Usage: ${NAME} generate --start-price <price> [options]

Prints a simulated price series, or OHLCV candles with --candles.

Options:
  --start-price <n>       first price (required)
  --length <n>            number of prices or candles (default 100)
  --candles               print OHLCV candles instead of prices
  --sub-steps <n>         price steps inside each candle (default 20)
  --base-volume <n>       average volume of a candle (default 1000000)
  --format <format>       ${OUTPUT_FORMATS.join(', ')} (default json)
${describeFlags(MODEL_FLAGS)}
`;

const SERVE_HELP = `Usage: ${NAME} serve --symbol <SYMBOL=PRICE> [options]

Serves simulated prices over HTTP with server-sent events (and WebSocket with
--websocket) until interrupted. Each symbol gets its own seed when --seed is set.

Options:
  --symbol <SYMBOL=PRICE> a symbol and its start price; repeat for more
  --interval <ms>         milliseconds between ticks (default 1000)
  --port <n>              port to listen on (default 3030)
  --host <host>           interface to listen on (default 127.0.0.1)
  --cors                  allow cross-origin requests from any origin
  --cors-origin <origin>  allow cross-origin requests from one origin only
  --websocket             also serve WebSocket; needs the ws package
${describeFlags(MODEL_FLAGS)}
`;

const HELP = `Usage: ${NAME} <command> [options]

Commands:
  generate    print a simulated price series or candles
  serve       run a mock price server

Run '${NAME} <command> --help' for the options of a command.
Options:
  --help      show this help
  --version   show the version
`;

declare const __PACKAGE_VERSION__: string;

function parse(args: string[], extra: ParseArgsOptionsConfig): Record<string, unknown> {
    const { values } = parseArgs({
        args,
        options: { help: { type: 'boolean' }, ...flagDefinitions(MODEL_FLAGS), ...extra },
        allowPositionals: false,
        strict: true
    });
    return values;
}

function requireNumber(values: Record<string, unknown>, flag: string): number {
    const value = values[flag];
    if (typeof value !== 'string') throw new CliUsageError(`--${flag} is required`);
    return parseNumber(flag, value);
}

function optionalNumber(values: Record<string, unknown>, flag: string): number | undefined {
    const value = values[flag];
    return typeof value === 'string' ? parseNumber(flag, value) : undefined;
}

function runGenerate(args: string[], io: CliIo): number {
    const values = parse(args, {
        'start-price': { type: 'string' },
        length: { type: 'string' },
        candles: { type: 'boolean' },
        'sub-steps': { type: 'string' },
        'base-volume': { type: 'string' },
        format: { type: 'string' }
    });
    if (values.help) {
        io.stdout(GENERATE_HELP);
        return 0;
    }
    const format = typeof values.format === 'string' ? values.format : 'json';
    if (!isOutputFormat(format)) {
        throw new CliUsageError(`--format must be one of ${OUTPUT_FORMATS.join(', ')}`);
    }
    const options = {
        ...optionsFromFlags(MODEL_FLAGS, values),
        startPrice: requireNumber(values, 'start-price'),
        length: optionalNumber(values, 'length')
    } as StockPriceOptions;

    if (values.candles) {
        const candleOptions: CandleOptions = {
            ...options,
            subSteps: optionalNumber(values, 'sub-steps'),
            baseVolume: optionalNumber(values, 'base-volume')
        };
        io.stdout(formatCandles(getCandles(candleOptions).candles, format));
    } else {
        io.stdout(formatSeries(getStockPrices(options), format));
    }
    return 0;
}

/** Splits `ACME=100` into a symbol and its start price. */
function parseSymbol(spec: string): [string, number] {
    const separator = spec.lastIndexOf('=');
    if (separator <= 0) {
        throw new CliUsageError(`--symbol expects SYMBOL=PRICE, got ${JSON.stringify(spec)}`);
    }
    return [spec.slice(0, separator), parseNumber('symbol', spec.slice(separator + 1))];
}

function buildServerOptions(values: Record<string, unknown>): MockPriceServerOptions {
    const specs = Array.isArray(values.symbol) ? (values.symbol as string[]) : [];
    if (specs.length === 0) throw new CliUsageError('at least one --symbol is required');
    const shared = {
        ...optionsFromFlags(MODEL_FLAGS, values),
        interval: optionalNumber(values, 'interval')
    } as PriceStreamOptions;
    const symbols: Record<string, PriceStreamOptions> = {};
    specs.map(parseSymbol).forEach(([symbol, startPrice], index) => {
        // Distinct seeds keep seeded symbols from moving in lockstep.
        const seed = shared.seed === undefined ? undefined : shared.seed + index;
        symbols[symbol] = { ...shared, startPrice, seed };
    });
    const corsOrigin = values['cors-origin'];
    return {
        symbols,
        port: optionalNumber(values, 'port'),
        host: typeof values.host === 'string' ? values.host : undefined,
        cors: typeof corsOrigin === 'string' ? corsOrigin : values.cors === true,
        websocket: values.websocket === true
    };
}

async function runServe(args: string[], io: CliIo): Promise<number> {
    const values = parse(args, {
        symbol: { type: 'string', multiple: true },
        interval: { type: 'string' },
        port: { type: 'string' },
        host: { type: 'string' },
        cors: { type: 'boolean' },
        'cors-origin': { type: 'string' },
        websocket: { type: 'boolean' }
    });
    if (values.help) {
        io.stdout(SERVE_HELP);
        return 0;
    }
    const serverOptions = buildServerOptions(values);
    const server = createMockPriceServer({
        ...serverOptions,
        onError: (error) => {
            io.stderr(`${NAME}: ${error instanceof Error ? error.message : String(error)}\n`);
        }
    });
    const url = await server.listen();
    io.stdout(`Serving ${Object.keys(serverOptions.symbols).join(', ')} at ${url}\n`);
    io.stdout(`  GET ${url}/symbols/:symbol/stream for server-sent events\n`);
    await new Promise<void>((resolve) => {
        if (io.signal?.aborted) resolve();
        io.signal?.addEventListener('abort', () => {
            resolve();
        });
    });
    await server.close();
    return 0;
}

/**
 * Runs the command line with `args` (without the node and script paths) and resolves
 * with the exit code. Errors are written to `io.stderr` instead of thrown.
 */
export async function runCli(args: readonly string[], io: CliIo): Promise<number> {
    const [command, ...rest] = args;
    try {
        if (command === 'generate') return runGenerate(rest, io);
        if (command === 'serve') return await runServe(rest, io);
        if (command === '--version' || command === '-v') {
            io.stdout(`${__PACKAGE_VERSION__}\n`);
            return 0;
        }
        if (command === undefined || command === '--help' || command === '-h') {
            io.stdout(HELP);
            return 0;
        }
        throw new CliUsageError(`unknown command ${JSON.stringify(command)}`);
    } catch (error) {
        if (error instanceof CliUsageError || error instanceof StockPriceOptionsError) {
            io.stderr(`${NAME}: ${error.message}\nRun '${NAME} --help' for usage.\n`);
            return 2;
        }
        // parseArgs reports unknown flags and missing values with ERR_PARSE_ARGS_* codes.
        if (
            error instanceof TypeError &&
            'code' in error &&
            String(error.code).startsWith('ERR_PARSE_ARGS')
        ) {
            io.stderr(`${NAME}: ${error.message}\nRun '${NAME} --help' for usage.\n`);
            return 2;
        }
        io.stderr(`${NAME}: ${error instanceof Error ? error.message : String(error)}\n`);
        return 1;
    }
}
