/**
 * Pins the last price of a path to `endPrice` while keeping its shape, like a
 * Brownian bridge: the gap between the simulated and the wanted end is spread evenly
 * over the path in log space, so price i moves by exp(gap * i / n). The start stays
 * put and every step keeps its random part. Paths that touch 0 are corrected
 * linearly instead, since 0 has no logarithm.
 */
export function pinEndPrice(prices: readonly number[], endPrice: number): number[] {
    const steps = prices.length - 1;
    const last = prices[steps];
    if (steps < 1 || last === undefined) return [...prices];

    if (prices.every((price) => price > 0)) {
        const logGap = Math.log(endPrice / last);
        return prices.map((price, i) => price * Math.exp((logGap * i) / steps));
    }
    const gap = endPrice - last;
    return prices.map((price, i) => price + (gap * i) / steps);
}
