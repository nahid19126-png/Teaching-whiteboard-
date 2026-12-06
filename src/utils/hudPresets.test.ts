import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HUD_ITEM_ORDER,
  HUD_PRESETS,
  clampHudScale,
  createHudLayoutFromPreset,
  getDefaultHudLayout,
  moveHudItemByDelta,
  resolveAnchoredPopoverPosition,
  resolveHudItemScreenRect,
  sanitizeHudLayout,
  scaleAllHudItems,
} from './hudPresets';

test('all 6 required device HUD presets exist and define valid items', () => {
  const ids = HUD_PRESETS.map((p) => p.id);
  assert.deepEqual(ids, [
    'default',
    'phone',
    'tablet',
    'laptop',
    'desktop',
    'left-handed',
  ]);

  for (const preset of HUD_PRESETS) {
    for (const itemId of HUD_ITEM_ORDER) {
      const item = preset.items[itemId];
      assert.ok(item, `Missing ${itemId} in preset ${preset.id}`);
      assert.ok(item.xPct >= 0 && item.xPct <= 1);
      assert.ok(item.yPct >= 0 && item.yPct <= 1);
      assert.ok(item.scale >= 0.75 && item.scale <= 1.5);
    }
  }
});

test('desktop preset applies high-visibility large HUD scale (>= 125%) and phone applies compact scale', () => {
  const desktop = createHudLayoutFromPreset('desktop');
  const phone = createHudLayoutFromPreset('phone');
  assert.ok(desktop.items.penEraser.scale >= 1.25);
  assert.ok(desktop.items.zoom.scale >= 1.25);
  assert.ok(phone.items.penEraser.scale < 1.0);
  assert.ok(phone.items.zoom.yPct > 0.8);
});

test('left-handed preset places primary pen/eraser and menu on left half of screen', () => {
  const left = createHudLayoutFromPreset('left-handed');
  assert.ok(left.items.penEraser.xPct < 0.3);
  assert.ok(left.items.mainMenu.xPct < 0.3);
  assert.ok(left.items.undoRedo.xPct < 0.3);
  assert.ok(left.items.zoom.xPct < 0.3);
});

test('resolveHudItemScreenRect clamps large scaled controls inside viewport boundaries', () => {
  const rect = resolveHudItemScreenRect(
    'penEraser',
    { xPct: 0.99, yPct: 0.99, scale: 1.5 },
    1440,
    900,
    12
  );
  assert.ok(rect.visualLeft + rect.visualWidth <= 1440 - 11.99);
  assert.ok(rect.visualTop + rect.visualHeight <= 900 - 11.99);
  assert.ok(rect.visualLeft >= 12);
  assert.ok(rect.visualTop >= 12);
});

test('moveHudItemByDelta preserves scale and clamps normalized position within screen', () => {
  const start = { xPct: 0.5, yPct: 0.94, scale: 1.2 };
  const moved = moveHudItemByDelta('penEraser', start, -5000, -400, 1440, 900, 12);
  assert.equal(moved.scale, 1.2);
  const resolved = resolveHudItemScreenRect('penEraser', moved, 1440, 900, 12);
  assert.ok(Math.abs(resolved.visualLeft - 12) < 1);
});

test('scaleAllHudItems updates all 6 HUD buttons and marks layout custom', () => {
  const base = createHudLayoutFromPreset('tablet');
  const scaled = scaleAllHudItems(base, 1.4);
  assert.equal(scaled.presetId, 'custom');
  for (const id of HUD_ITEM_ORDER) {
    assert.equal(scaled.items[id].scale, 1.4);
  }
  assert.equal(clampHudScale(3.0), 1.5);
  assert.equal(clampHudScale(0.2), 0.75);
});

test('resolveAnchoredPopoverPosition anchors above bottom triggers and below top triggers without clipping', () => {
  const bottomTrigger = resolveHudItemScreenRect(
    'penEraser',
    { xPct: 0.1, yPct: 0.93, scale: 1.05 },
    1440,
    900
  );
  const penPos = resolveAnchoredPopoverPosition(bottomTrigger, 476, 360, 1440, 900);
  assert.equal(penPos.placement, 'above');
  assert.ok(penPos.left >= 12);
  assert.ok(penPos.left + 476 <= 1440 - 12);
  assert.ok(penPos.top + 360 <= bottomTrigger.visualTop);

  const topTrigger = resolveHudItemScreenRect(
    'zoom',
    { xPct: 0.97, yPct: 0.05, scale: 1.0 },
    1440,
    900
  );
  const zoomPos = resolveAnchoredPopoverPosition(topTrigger, 288, 280, 1440, 900);
  assert.equal(zoomPos.placement, 'below');
  assert.ok(zoomPos.left + 288 <= 1440 - 12);
  assert.ok(zoomPos.top >= topTrigger.visualTop + topTrigger.visualHeight);
});

test('sanitizeHudLayout recovers safely from malformed stored payloads', () => {
  const fallback = getDefaultHudLayout();
  assert.deepEqual(sanitizeHudLayout(null), fallback);
  const partial = sanitizeHudLayout({
    presetId: 'phone',
    items: { zoom: { xPct: 5, yPct: -2, scale: 9 } },
  });
  assert.equal(partial.presetId, 'phone');
  assert.equal(partial.items.zoom.xPct, 1);
  assert.equal(partial.items.zoom.yPct, 0);
  assert.equal(partial.items.zoom.scale, 1.5);
});
