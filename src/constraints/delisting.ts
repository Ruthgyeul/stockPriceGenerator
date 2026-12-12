// Continuous price models (GBM/RandomWalk) decay exponentially and can never land on
// exactly 0, so "delisting" is defined as dropping to or below a near-worthless
// threshold rather than requiring the literal value 0.
export function applyDelisting(price: number, threshold: number): number {
    return price <= threshold ? 0 : price;
}
