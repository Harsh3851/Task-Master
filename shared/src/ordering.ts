import { ORDER_STEP } from './constants';

/** Smallest gap we allow between neighbours before a column must be rebalanced. */
export const MIN_ORDER_GAP = 1e-6;

/**
 * Fractional ranking: returns an order value that sorts between `prev` and
 * `next`. Either side may be missing (moving to the top or bottom of a column).
 */
export function orderBetween(prev?: number | null, next?: number | null): number {
  const hasPrev = typeof prev === 'number';
  const hasNext = typeof next === 'number';
  if (hasPrev && hasNext) return (prev + next) / 2;
  if (hasPrev) return prev + ORDER_STEP;
  if (hasNext) return next - ORDER_STEP;
  return ORDER_STEP;
}

/** True when two neighbours are too close to fit another value between them. */
export function needsRebalance(prev?: number | null, next?: number | null): boolean {
  return typeof prev === 'number' && typeof next === 'number' && next - prev < MIN_ORDER_GAP;
}

/** Evenly re-spaced order values for `count` items, preserving sequence. */
export function rebalancedOrders(count: number): number[] {
  return Array.from({ length: count }, (_, i) => (i + 1) * ORDER_STEP);
}
