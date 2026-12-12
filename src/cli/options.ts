import type { StockPriceOptions } from '../types/options';

/** A command-line flag that maps to one library option. */
interface OptionFlag {
    flag: string;
    key: keyof StockPriceOptions;
    kind: 'number' | 'string';
    description: string;
}

/** Flags shared by `generate` and `serve`; each sets the option of the same name. */
export const MODEL_FLAGS: readonly OptionFlag[] = [
    {
        flag: 'algorithm',
        key: 'algorithm',
        kind: 'string',
        description: 'RandomWalk, GBM, OU, JumpDiffusion, or GARCH'
    },
    {
        flag: 'scenario',
        key: 'scenario',
        kind: 'string',
        description: 'bull, bear, sideways, crash, or volatile'
    },
    {
        flag: 'volatility',
        key: 'volatility',
        kind: 'number',
        description: 'annualized volatility, such as 0.3'
    },
    { flag: 'drift', key: 'drift', kind: 'number', description: 'annualized drift, such as 0.05' },
    { flag: 'seed', key: 'seed', kind: 'number', description: 'seed for a reproducible series' },
    { flag: 'min', key: 'min', kind: 'number', description: 'lower price bound' },
    { flag: 'max', key: 'max', kind: 'number', description: 'upper price bound' },
    {
        flag: 'decimals',
        key: 'decimals',
        kind: 'number',
        description: 'decimal places of each price'
    },
    {
        flag: 'tick-size',
        key: 'tickSize',
        kind: 'string',
        description: "price grid: a number or 'KRX'"
    },
    {
        flag: 'daily-price-limit',
        key: 'dailyPriceLimit',
        kind: 'number',
        description: 'daily limit as a fraction, such as 0.3'
    },
    {
        flag: 'steps-per-year',
        key: 'stepsPerYear',
        kind: 'number',
        description: 'steps that make up a year'
    },
    {
        flag: 'start-date',
        key: 'startDate',
        kind: 'string',
        description: 'date of the first price; adds timestamps'
    },
    {
        flag: 'timeframe',
        key: 'timeframe',
        kind: 'string',
        description: '1m, 5m, 15m, 30m, 1h, 4h, 1d, or 1w'
    },
    {
        flag: 'innovations',
        key: 'innovations',
        kind: 'string',
        description: 'normal or studentT shocks'
    },
    {
        flag: 'degrees-of-freedom',
        key: 'degreesOfFreedom',
        kind: 'number',
        description: 'Student-t degrees of freedom'
    }
];

/** Thrown for flags the CLI cannot turn into options. */
export class CliUsageError extends Error {
    constructor(message: string) {
        super(message);
        this.name = 'CliUsageError';
    }
}

/** Parses a numeric flag value, rejecting empty and non-numeric text. */
export function parseNumber(flag: string, value: string): number {
    const parsed = value.trim() === '' ? Number.NaN : Number(value);
    if (Number.isNaN(parsed)) {
        throw new CliUsageError(`--${flag} expects a number, got ${JSON.stringify(value)}`);
    }
    return parsed;
}

/** `parseArgs` option definitions for the given flags. */
export function flagDefinitions(flags: readonly OptionFlag[]): Record<string, { type: 'string' }> {
    return Object.fromEntries(flags.map(({ flag }) => [flag, { type: 'string' as const }]));
}

/** Builds library options from parsed flag values; validation is left to the library. */
export function optionsFromFlags(
    flags: readonly OptionFlag[],
    values: Readonly<Record<string, unknown>>
): Record<string, unknown> {
    const options: Record<string, unknown> = {};
    for (const { flag, key, kind } of flags) {
        const value = values[flag];
        if (typeof value !== 'string') continue;
        const isNumericTick =
            key === 'tickSize' && value.trim() !== '' && !Number.isNaN(Number(value));
        options[key] = kind === 'number' || isNumericTick ? parseNumber(flag, value) : value;
    }
    return options;
}

/** Help lines for flags, aligned in two columns. */
export function describeFlags(flags: readonly OptionFlag[]): string {
    const width = Math.max(...flags.map(({ flag }) => flag.length)) + 4;
    return flags
        .map(({ flag, description }) => `  --${flag.padEnd(width)}${description}`)
        .join('\n');
}

export type { OptionFlag };
