import test from 'node:test';
import assert from 'node:assert/strict';
import {
  autoDetectDeviceConfig,
  computeBatchRange,
  computeSlideLimits,
  getBatchForSlideIndex,
  getDefaultDeviceConfig,
  sanitizeDeviceConfig,
} from './deviceConfig';

test('computeSlideLimits assigns safe 15-20 slide limits for 2GB-4GB RAM and 100+ for 8GB-12GB+', () => {
  const low2gb = computeSlideLimits({
    ram: '2gb',
    processor: 'budget',
    memoryMode: 'saver',
    unlockMoreSlides: false,
  });
  assert.ok(low2gb.maxSlides >= 12 && low2gb.maxSlides <= 20);
  assert.ok(low2gb.activeBatchSize >= 8 && low2gb.activeBatchSize <= 12);

  const mid4gb = computeSlideLimits({
    ram: '4gb',
    processor: 'mid-range',
    memoryMode: 'balanced',
    unlockMoreSlides: false,
  });
  assert.equal(mid4gb.maxSlides, 20);
  assert.equal(mid4gb.activeBatchSize, 12);

  const mid6gb = computeSlideLimits({
    ram: '6gb',
    processor: 'mid-range',
    memoryMode: 'balanced',
    unlockMoreSlides: false,
  });
  assert.ok(mid6gb.maxSlides >= 40 && mid6gb.maxSlides <= 50);

  const high8gb = computeSlideLimits({
    ram: '8gb',
    processor: 'high-end',
    memoryMode: 'performance',
    unlockMoreSlides: false,
  });
  assert.ok(high8gb.maxSlides >= 100);

  const desktop12gb = computeSlideLimits({
    ram: '12gb+',
    processor: 'high-end',
    memoryMode: 'performance',
    unlockMoreSlides: false,
  });
  assert.ok(desktop12gb.maxSlides >= 150);
});

test('unlockMoreSlides override increases slide limit while keeping active batch safe on low RAM', () => {
  const unlockedLow = computeSlideLimits({
    ram: '2gb',
    processor: 'budget',
    memoryMode: 'saver',
    unlockMoreSlides: true,
  });
  assert.ok(unlockedLow.maxSlides >= 120);
  assert.ok(unlockedLow.activeBatchSize <= 12);
  assert.ok(unlockedLow.warningNote && unlockedLow.warningNote.includes('low RAM'));
});

test('autoDetectDeviceConfig classifies low-end mobile and high-end desktop hints cleanly', () => {
  const phone = autoDetectDeviceConfig({ deviceMemory: 2, hardwareConcurrency: 4 });
  assert.equal(phone.ram, '2gb');
  assert.equal(phone.processor, 'budget');
  assert.equal(phone.memoryMode, 'saver');

  const workstation = autoDetectDeviceConfig({ deviceMemory: 16, hardwareConcurrency: 12 });
  assert.equal(workstation.ram, '12gb+');
  assert.equal(workstation.processor, 'high-end');
  assert.equal(workstation.memoryMode, 'performance');
});

test('computeBatchRange and getBatchForSlideIndex paginate slide batches accurately', () => {
  const b0 = computeBatchRange(25, 0, 10);
  assert.deepEqual(b0, { batchIndex: 0, totalBatches: 3, startIndex: 0, endIndex: 10 });

  const b2 = computeBatchRange(25, 2, 10);
  assert.deepEqual(b2, { batchIndex: 2, totalBatches: 3, startIndex: 20, endIndex: 25 });

  assert.equal(getBatchForSlideIndex(0, 10), 0);
  assert.equal(getBatchForSlideIndex(11, 10), 1);
  assert.equal(getBatchForSlideIndex(24, 10), 2);
});

test('sanitizeDeviceConfig falls back gracefully on invalid persisted values', () => {
  assert.deepEqual(sanitizeDeviceConfig(null), getDefaultDeviceConfig());
  const cleaned = sanitizeDeviceConfig({
    ram: '99gb',
    processor: 'high-end',
    memoryMode: 'invalid',
    unlockMoreSlides: 1,
  });
  assert.equal(cleaned.ram, '4gb');
  assert.equal(cleaned.processor, 'high-end');
  assert.equal(cleaned.memoryMode, 'balanced');
  assert.equal(cleaned.unlockMoreSlides, true);
});
