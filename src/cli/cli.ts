import { parseArgs } from 'node:util';
import type { ParseArgsOptionsConfig } from 'node:util';
import { getStockPrices } from '../core/series';
import { getCandles } from '../candles/candles';
import { StockPriceOptionsError } from '../core/errors';
import type { StockPriceOptions } from '../types/options';
import type { CandleOptions } from '../types/candle';
import { formatCandles, formatSeries, isOutputFormat, OUTPUT_FORMATS } from './format';
import {
    CliUsageError,
    describeFlags,
    flagDefinitions,
    MODEL_FLAGS,
    optionsFromFlags,
    parseNumber
} from './options';

/** Where the CLI writes. */
export interface CliIo {
    stdout: (text: string) => void;
    stderr: (text: string) => void;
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

const HELP = `Usage: ${NAME} <command> [options]

Commands:
  generate    print a simulated price series or candles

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

/**
 * Runs the command line with `args` (without the node and script paths) and resolves
 * with the exit code. Errors are written to `io.stderr` instead of thrown.
 */
export function runCli(args: readonly string[], io: CliIo): Promise<number> {
    return Promise.resolve(runCommand(args, io));
}

function runCommand(args: readonly string[], io: CliIo): number {
    const [command, ...rest] = args;
    try {
        if (command === 'generate') return runGenerate(rest, io);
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
