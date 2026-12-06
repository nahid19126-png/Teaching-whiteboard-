import test from 'node:test';
import assert from 'node:assert/strict';
import type { TextObject } from '../types/board';
import {
  computeResizedTextObject,
  fitFontSizeToBox,
  measureTextBox,
} from './textMetrics';
import { getObjectBounds } from './geometry';

test('measureTextBox never underestimates rendered text width or height', () => {
  const m = measureTextBox('WWWWMMMM Quadratic Formula', 32);
  assert.ok(m.width > 120);
  assert.ok(m.height >= 32 * 1.28 + 12);

  // Even if stored TextObject dimensions are artificially small, getObjectBounds expands to enclose text
  const undersized: TextObject = {
    id: 't1',
    kind: 'text',
    text: 'WWWWMMMM Quadratic Formula',
    fontSize: 48,
    color: '#111827',
    x: 100,
    y: 100,
    width: 60,
    height: 30,
  };
  const bounds = getObjectBounds(undersized);
  const exact = measureTextBox(undersized.text, undersized.fontSize, undersized.width);
  assert.ok(bounds.width >= exact.width);
  assert.ok(bounds.height >= exact.height);
});

test('fitFontSizeToBox enlarges and shrinks font size without overflowing target box', () => {
  const largeFont = fitFontSizeToBox('Hello World', 420, 140);
  assert.ok(largeFont > 24);
  const largeMeasured = measureTextBox('Hello World', largeFont, 420);
  assert.ok(largeMeasured.width <= 420.5);
  assert.ok(largeMeasured.height <= 140.5);

  const smallFont = fitFontSizeToBox('Hello World', 120, 42);
  assert.ok(smallFont < largeFont);
  const smallMeasured = measureTextBox('Hello World', smallFont, 120);
  assert.ok(smallMeasured.width <= 120.5);
  assert.ok(smallMeasured.height <= 42.5);
});

test('computeResizedTextObject keeps text strictly inside box for corner, horizontal, and vertical handles', () => {
  const initialMeasured = measureTextBox('Smart Teaching Board App', 24, 560);
  const initial: TextObject = {
    id: 't1',
    kind: 'text',
    text: 'Smart Teaching Board App',
    fontSize: 24,
    color: '#111827',
    x: 200,
    y: 200,
    width: initialMeasured.width,
    height: initialMeasured.height,
  };

  // 1) Enlarge via SE corner
  const enlarged = computeResizedTextObject(initial, 'se', {
    x: initial.x,
    y: initial.y,
    width: initial.width * 2,
    height: initial.height * 2,
  });
  assert.ok(enlarged.fontSize > initial.fontSize);
  const mEnlarged = measureTextBox(enlarged.text, enlarged.fontSize, enlarged.width);
  assert.ok(enlarged.width >= mEnlarged.width);
  assert.ok(enlarged.height >= mEnlarged.height);
  assert.equal(enlarged.x, initial.x);
  assert.equal(enlarged.y, initial.y);

  // 2) Narrow horizontally via E handle -> wraps cleanly and expands height so text stays inside
  const narrowed = computeResizedTextObject(initial, 'e', {
    x: initial.x,
    y: initial.y,
    width: 110,
    height: initial.height,
  });
  assert.equal(narrowed.fontSize, initial.fontSize);
  const mNarrowed = measureTextBox(narrowed.text, narrowed.fontSize, narrowed.width);
  assert.ok(mNarrowed.lines.length >= 2);
  assert.ok(narrowed.width >= mNarrowed.width);
  assert.ok(narrowed.height >= mNarrowed.height);

  // 3) Pull N handle upward -> scales font up while keeping bottom edge anchored
  const pulledUp = computeResizedTextObject(initial, 'n', {
    x: initial.x,
    y: initial.y - initial.height,
    width: initial.width,
    height: initial.height * 2,
  });
  assert.ok(pulledUp.fontSize > initial.fontSize);
  const mPulledUp = measureTextBox(pulledUp.text, pulledUp.fontSize, pulledUp.width);
  assert.ok(pulledUp.width >= mPulledUp.width);
  assert.ok(pulledUp.height >= mPulledUp.height);
  assert.ok(Math.abs((pulledUp.y + pulledUp.height) - (initial.y + initial.height)) < 1e-6);
});
