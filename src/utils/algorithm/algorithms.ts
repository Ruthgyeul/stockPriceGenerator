import { randomWalkStep } from '../../models/randomWalk';
import { gbmStep } from '../../models/gbm';
import { ouStep } from '../../models/ou';
import { jumpDiffusionStep } from '../../models/jumpDiffusion';

export const algorithms = {
    RandomWalk: randomWalkStep,
    GBM: gbmStep,
    OU: ouStep,
    JumpDiffusion: jumpDiffusionStep
} as const;

export type Algorithm = keyof typeof algorithms;
