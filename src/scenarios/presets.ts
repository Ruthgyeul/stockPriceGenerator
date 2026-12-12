import type { StockPriceOptions } from '../types/options';
import type { Algorithm } from '../models/registry';

/** Option values a scenario sets; anything passed explicitly overrides them. */
export type ScenarioPreset = Readonly<
    { algorithm: Algorithm } & Pick<
        StockPriceOptions,
        'drift' | 'volatility' | 'reversionSpeed' | 'jumpIntensity' | 'jumpMean' | 'jumpVolatility'
    >
>;

/**
 * Ready-made market regimes. Values are annualized:
 * - bull: steady +30% a year with moderate swings;
 * - bear: steady -30% a year with slightly larger swings;
 * - sideways: mean-reverting around the start price;
 * - crash: falling with frequent large downward jumps;
 * - volatile: no trend and very large swings.
 */
export const SCENARIOS = {
    bull: { algorithm: 'GBM', drift: 0.3, volatility: 0.2 },
    bear: { algorithm: 'GBM', drift: -0.3, volatility: 0.25 },
    sideways: { algorithm: 'OU', drift: 0, volatility: 0.15, reversionSpeed: 5 },
    crash: {
        algorithm: 'JumpDiffusion',
        drift: -0.2,
        volatility: 0.4,
        jumpIntensity: 4,
        jumpMean: -0.15,
        jumpVolatility: 0.1
    },
    volatile: { algorithm: 'GBM', drift: 0, volatility: 0.8 }
} as const satisfies Record<string, ScenarioPreset>;

/** Name of a scenario preset. */
export type Scenario = keyof typeof SCENARIOS;

export const SCENARIO_NAMES = Object.keys(SCENARIOS) as Scenario[];

export function isScenario(value: unknown): value is Scenario {
    return typeof value === 'string' && Object.hasOwn(SCENARIOS, value);
}

/** Fills options the caller left undefined from the scenario, if one is chosen. */
export function applyScenario<T extends StockPriceOptions>(options: T): T {
    if (!isScenario(options.scenario)) return options;
    const merged: Record<string, unknown> = { ...SCENARIOS[options.scenario] };
    for (const [key, value] of Object.entries(options)) {
        if (value !== undefined) merged[key] = value;
    }
    return merged as T;
}
