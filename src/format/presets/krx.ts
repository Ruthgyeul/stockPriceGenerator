import type { TickSizeTable } from '../tickSize';

/**
 * Korea Exchange (KOSPI and KOSDAQ) tick sizes in KRW, as revised on 2023-01-25.
 * Each row applies to prices below `below`; prices from 500,000 up use 1,000.
 */
export const KRX_TICK_SIZES: TickSizeTable = {
    tiers: [
        { below: 2_000, tick: 1 },
        { below: 5_000, tick: 5 },
        { below: 20_000, tick: 10 },
        { below: 50_000, tick: 50 },
        { below: 200_000, tick: 100 },
        { below: 500_000, tick: 500 }
    ],
    top: 1_000
};
