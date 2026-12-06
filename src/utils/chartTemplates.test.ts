import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeAxisTicks,
  computePieSlices,
  computeXYTicks,
  createBlankTemplate,
  templateToGraphObject,
} from './chartTemplates';

test('computeAxisTicks generates exact custom step intervals for Bar and Line graphs', () => {
  const step5 = computeAxisTicks([5, 15, 10, 20], 0, 20, 5);
  assert.deepEqual(step5.ticks, [0, 5, 10, 15, 20]);

  const step2 = computeAxisTicks([3, 7, 9], 0, 10, 2);
  assert.deepEqual(step2.ticks, [0, 2, 4, 6, 8, 10]);

  // Auto-rounds max upward cleanly to a step multiple if data exceeds yMax
  const autoExpand = computeAxisTicks([4, 18, 22], 0, 20, 4);
  assert.deepEqual(autoExpand.ticks, [0, 4, 8, 12, 16, 20, 24]);
});

test('computeXYTicks produces evenly spaced ticks around zero for custom X-Y axis scales', () => {
  const ticks = computeXYTicks(-10, 10, 5);
  assert.deepEqual(ticks.ticks, [-10, -5, 0, 5, 10]);

  const positiveOnly = computeXYTicks(0, 12, 3);
  assert.deepEqual(positiveOnly.ticks, [0, 3, 6, 9, 12]);
});

test('computePieSlices auto-calculates accurate percentages from arbitrary numbers (e.g. 2, 4, 8, 16)', () => {
  const slices = computePieSlices([2, 4, 8, 16], ['A', 'B', 'C', 'D']);
  assert.equal(slices.length, 4);
  assert.equal(slices[0].percent, 7);  // 2/30 = 6.67% -> 7%
  assert.equal(slices[1].percent, 13); // 4/30 = 13.33% -> 13%
  assert.equal(slices[2].percent, 27); // 8/30 = 26.67% -> 27%
  assert.equal(slices[3].percent, 53); // 16/30 = 53.33% -> 53%
  assert.equal(slices[0].displayText, 'A (7%)');
});

test('templateToGraphObject converts Pie, Bar, Line, and X-Y templates into centered GraphObjects', () => {
  const barTpl = createBlankTemplate('bar');
  barTpl.name = 'Quiz Scores';
  barTpl.yMin = 0;
  barTpl.yMax = 30;
  barTpl.yStep = 5;

  const barObj = templateToGraphObject(barTpl, { x: 640, y: 400 }, 'g_bar');
  assert.equal(barObj.graphType, 'bar');
  assert.equal(barObj.title, 'Quiz Scores');
  assert.equal(barObj.yStep, 5);
  assert.equal(barObj.yMax, 30);
  assert.equal(barObj.x + barObj.width / 2, 640);
  assert.equal(barObj.y + barObj.height / 2, 400);

  const xyTpl = createBlankTemplate('xy-axis');
  xyTpl.xyXStep = 2;
  xyTpl.xyYStep = 5;
  const xyObj = templateToGraphObject(xyTpl, { x: 500, y: 300 }, 'g_xy');
  assert.equal(xyObj.graphType, 'xy-axis');
  assert.equal(xyObj.xyXStep, 2);
  assert.equal(xyObj.xyYStep, 5);
});
