import { describe, expect, test } from 'vitest';
import * as pkg from '../src';
import type { Algorithm, StockPriceOptions } from '../src';

describe('package entry', () => {
    test('exposes the public functions', () => {
        expect(Object.keys(pkg).sort()).toEqual([
            'StockPriceOptionsError',
            'createPriceStream',
            'getCandles',
            'getContStockPrices',
            'getStockPrices',
            'iteratePrices',
            'logReturns',
            'maxDrawdown',
            'realizedVolatility',
            'simpleReturns',
            'streamPrices'
        ]);
    });

    test('exports the Algorithm type for typing options', () => {
        const algorithms: Algorithm[] = ['RandomWalk', 'GBM', 'OU', 'JumpDiffusion', 'GARCH'];
        for (const algorithm of algorithms) {
            const options: StockPriceOptions = { startPrice: 100, length: 3, seed: 1, algorithm };
            expect(pkg.getStockPrices(options).data).toHaveLength(3);
        }
    });
});
