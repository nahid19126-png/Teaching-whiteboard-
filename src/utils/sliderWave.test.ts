import test from 'node:test';
import assert from 'node:assert/strict';
import { computeNormalizedRatio, computeTickWaveMetrics } from './sliderWave';

test('computeNormalizedRatio clamps values cleanly between 0 and 1', () => {
  assert.equal(computeNormalizedRatio(0, 0, 100), 0);
  assert.equal(computeNormalizedRatio(50, 0, 100), 0.5);
  assert.equal(computeNormalizedRatio(150, 0, 100), 1);
  assert.equal(computeNormalizedRatio(-10, 0, 100), 0);
  assert.equal(computeNormalizedRatio(1.5, 0.5, 2.5), 0.5);
});

test('computeTickWaveMetrics creates a smooth upward arch peaking at the thumb position', () => {
  const metrics = computeTickWaveMetrics(29, 0.5, true);
  assert.equal(metrics.length, 29);

  const center = metrics[14]; // ratio = 0.5
  const edge = metrics[0]; // ratio = 0

  assert.ok(center.proximity > 0.99);
  assert.ok(center.liftPx < -7); // arches upward (negative Y)
  assert.ok(center.heightPx > edge.heightPx);
  assert.ok(center.opacity > edge.opacity);
  assert.ok(Math.abs(metrics[13].liftPx - metrics[15].liftPx) < 1e-6);
});
