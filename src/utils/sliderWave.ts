export interface TickWaveMetric {
  index: number;
  ratio: number;
  proximity: number; // 0..1 Gaussian proximity to thumb
  liftPx: number; // upward Y displacement in px (negative = arches up)
  heightPx: number; // tick height in px
  opacity: number; // 0.25..1
}

/**
 * Normalizes a slider value into [0, 1] safely.
 */
export function computeNormalizedRatio(
  value: number,
  min: number,
  max: number
): number {
  if (max <= min) return 0;
  const raw = (value - min) / (max - min);
  return Math.max(0, Math.min(1, raw));
}

/**
 * Computes per-tick height, upward arch lift, and opacity along a smooth
 * bell-curve wave centered at the current thumb position.
 */
export function computeTickWaveMetrics(
  tickCount: number,
  thumbRatio: number,
  isDragging = false
): TickWaveMetric[] {
  const safeCount = Math.max(2, Math.floor(tickCount));
  const clampedRatio = Math.max(0, Math.min(1, thumbRatio));
  const sigma = 0.14;
  const maxLift = isDragging ? 9 : 6.5;
  const baseHeight = 9;
  const maxBonusHeight = isDragging ? 11 : 8;

  const metrics: TickWaveMetric[] = [];
  for (let i = 0; i < safeCount; i++) {
    const ratio = i / (safeCount - 1);
    const dist = ratio - clampedRatio;
    const proximity = Math.exp(-Math.pow(dist / sigma, 2));
    const liftPx = -Number((proximity * maxLift).toFixed(2));
    const heightPx = Number((baseHeight + proximity * maxBonusHeight).toFixed(2));
    const opacity = Number((0.26 + proximity * 0.72).toFixed(3));
    metrics.push({
      index: i,
      ratio,
      proximity,
      liftPx,
      heightPx,
      opacity,
    });
  }
  return metrics;
}
