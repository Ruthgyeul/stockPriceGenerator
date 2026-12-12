import type { RandomSource } from '../random/rng';
import { standardNormal } from '../random/gaussian';

// E|Z| for a standard normal Z. Dividing by (1 + E|Z|) keeps the mean volume at the
// base volume when the move size scales it by (1 + |move| / expected move).
const MEAN_ABS_NORMAL = Math.sqrt(2 / Math.PI);

export interface VolumeParams {
    /** Average volume of a candle. */
    baseVolume: number;
    /** Log-normal spread of volume around the base, independent of price. */
    volumeVolatility: number;
}

export interface CandleMove {
    open: number;
    close: number;
    /** Standard deviation of a candle's log return, used to scale the move. */
    expectedMove: number;
}

/**
 * Volume of one candle: a log-normal draw around `baseVolume` (mean-preserving),
 * multiplied by how large the candle's move was relative to a typical move, so big
 * moves trade more:
 *   volume = base * exp(s*Z - s^2/2) * (1 + |ln(close/open)| / expectedMove) / (1 + E|Z|)
 * Candles that open and close at zero (delisted) trade nothing.
 */
export function generateVolume(
    move: CandleMove,
    params: VolumeParams,
    random: RandomSource
): number {
    const { open, close, expectedMove } = move;
    if (open <= 0 || close <= 0) return 0;

    const spread = params.volumeVolatility;
    const noise = Math.exp(spread * standardNormal(random) - (spread * spread) / 2);
    const moveSize = expectedMove > 0 ? Math.abs(Math.log(close / open)) / expectedMove : 0;
    return Math.round((params.baseVolume * noise * (1 + moveSize)) / (1 + MEAN_ABS_NORMAL));
}
