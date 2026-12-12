import { describe, expect, test } from 'vitest';
import { ALGORITHMS, MODELS, getModel, isAlgorithm } from '../../src/models/registry';

describe('model registry', () => {
    test('lists every built-in model under its own name', () => {
        expect(ALGORITHMS).toEqual(['RandomWalk', 'GBM', 'OU', 'JumpDiffusion', 'GARCH']);
        for (const name of ALGORITHMS) {
            expect(getModel(name).name).toBe(name);
        }
    });

    test('recognizes only registered names', () => {
        expect(isAlgorithm('GBM')).toBe(true);
        expect(isAlgorithm('gbm')).toBe(false);
        expect(isAlgorithm('toString')).toBe(false);
        expect(isAlgorithm(undefined)).toBe(false);
    });

    test('declares the model-specific parameters each model reads', () => {
        expect(MODELS.OU.parameters).toEqual(['longTermMean', 'reversionSpeed']);
        expect(MODELS.JumpDiffusion.parameters).toEqual([
            'jumpIntensity',
            'jumpMean',
            'jumpVolatility'
        ]);
        expect(MODELS.GARCH.parameters).toEqual(['garchAlpha', 'garchBeta']);
    });
});
