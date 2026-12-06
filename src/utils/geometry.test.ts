import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeArrowEndAngle,
  computeBoundsFromPoints,
  computePinchTransform,
  eraseInSelectedArea,
  eraseStrokesByCircle,
  getCombinedBounds,
  getObjectBounds,
  getRotationHandlePosition,
  getSelectionFrame,
  hitTestObject,
  hitTestStroke,
  pointInSelectionFrame,
  rotateObject,
  rotateStroke,
  scaleObjectInBounds,
  screenToWorld,
  translateObject,
  worldToScreen,
  zoomAtPoint,
} from './geometry';
import type { BoardObject, GraphObject, ShapeObject, Stroke, ViewportTransform } from '../types/board';

test('screenToWorld and worldToScreen roundtrip accurately under zoom and pan', () => {
  const view: ViewportTransform = { panX: 120, panY: -45, zoom: 1.75 };
  const worldPt = { x: 340, y: 210 };
  const screenPt = worldToScreen(worldPt, view);
  const recovered = screenToWorld(screenPt, view);
  assert.ok(Math.abs(recovered.x - worldPt.x) < 1e-6);
  assert.ok(Math.abs(recovered.y - worldPt.y) < 1e-6);
});

test('zoomAtPoint keeps the world point under the anchor stationary', () => {
  const view: ViewportTransform = { panX: 50, panY: 80, zoom: 1.0 };
  const anchor = { x: 400, y: 300 };
  const worldBefore = screenToWorld(anchor, view);
  const nextView = zoomAtPoint(view, 2.0, anchor);
  const worldAfter = screenToWorld(anchor, nextView);
  assert.equal(nextView.zoom, 2.0);
  assert.ok(Math.abs(worldAfter.x - worldBefore.x) < 1e-6);
  assert.ok(Math.abs(worldAfter.y - worldBefore.y) < 1e-6);
});

test('computePinchTransform handles simultaneous two-finger zoom and pan', () => {
  const prevView: ViewportTransform = { panX: 0, panY: 0, zoom: 1.0 };
  const prevP1 = { x: 100, y: 200 };
  const prevP2 = { x: 200, y: 200 }; // distance = 100, midpoint = (150, 200)
  const currP1 = { x: 150, y: 250 };
  const currP2 = { x: 350, y: 250 }; // distance = 200 (2x zoom), midpoint = (250, 250)

  const next = computePinchTransform(prevP1, prevP2, currP1, currP2, prevView);
  assert.equal(next.zoom, 2.0);
  const screenOfPrevMid = worldToScreen({ x: 150, y: 200 }, next);
  assert.ok(Math.abs(screenOfPrevMid.x - 250) < 1e-6);
  assert.ok(Math.abs(screenOfPrevMid.y - 250) < 1e-6);
});

test('computePinchTransform scales both zoom rate and two-finger pan speed by sensitivity', () => {
  const prevView: ViewportTransform = { panX: 0, panY: 0, zoom: 1.0 };
  const prevP1 = { x: 100, y: 200 };
  const prevP2 = { x: 200, y: 200 }; // dist = 100, mid = (150, 200)
  const currP1 = { x: 120, y: 230 };
  const currP2 = { x: 270, y: 230 }; // dist = 150 (1.5x), mid = (195, 230), deltaMid = (+45, +30)

  const slow = computePinchTransform(prevP1, prevP2, currP1, currP2, prevView, 0.5);
  assert.ok(Math.abs(slow.zoom - Math.sqrt(1.5)) < 1e-6);
  const slowMid = worldToScreen({ x: 150, y: 200 }, slow);
  assert.ok(Math.abs(slowMid.x - (150 + 22.5)) < 1e-6);
  assert.ok(Math.abs(slowMid.y - (200 + 15)) < 1e-6);

  const fast = computePinchTransform(prevP1, prevP2, currP1, currP2, prevView, 2.0);
  assert.ok(Math.abs(fast.zoom - 2.25) < 1e-6);
  const fastMid = worldToScreen({ x: 150, y: 200 }, fast);
  assert.ok(Math.abs(fastMid.x - (150 + 90)) < 1e-6);
  assert.ok(Math.abs(fastMid.y - (200 + 60)) < 1e-6);
});

test('eraseStrokesByCircle splits a stroke when erased in the middle', () => {
  let idCounter = 1;
  const stroke: Stroke = {
    id: 's1',
    penType: 'pen',
    color: '#111827',
    size: 4,
    opacity: 1,
    createdAt: 1,
    points: [
      { x: 0, y: 0 },
      { x: 20, y: 0 },
      { x: 50, y: 0 },
      { x: 80, y: 0 },
      { x: 100, y: 0 },
    ],
  };

  const res = eraseStrokesByCircle(
    [stroke],
    { x: 50, y: 0 },
    15,
    () => `seg_${++idCounter}`
  );
  assert.equal(res.changed, true);
  assert.equal(res.strokes.length, 2);
  assert.deepEqual(
    res.strokes[0].points.map((p) => p.x),
    [0, 20]
  );
  assert.deepEqual(
    res.strokes[1].points.map((p) => p.x),
    [80, 100]
  );
});

test('eraseInSelectedArea deletes objects and stroke points inside the rectangle', () => {
  let idCounter = 1;
  const stroke: Stroke = {
    id: 's1',
    penType: 'marker',
    color: '#2563EB',
    size: 8,
    opacity: 1,
    createdAt: 1,
    points: [
      { x: 10, y: 10 },
      { x: 25, y: 10 },
      { x: 150, y: 150 },
      { x: 250, y: 250 },
    ],
  };
  const graph: BoardObject = {
    id: 'g1',
    kind: 'graph',
    graphType: 'bar',
    x: 120,
    y: 120,
    width: 100,
    height: 100,
    gridDensity: 24,
  };
  const outsideShape: BoardObject = {
    id: 'sh1',
    kind: 'shape',
    shapeType: 'circle',
    x: 400,
    y: 400,
    width: 80,
    height: 80,
    strokeColor: '#111827',
    fillColor: 'transparent',
    strokeWidth: 3,
  };

  const res = eraseInSelectedArea(
    [stroke],
    [graph, outsideShape],
    { x: 100, y: 100, width: 100, height: 100 },
    () => `seg_${++idCounter}`
  );

  assert.equal(res.changed, true);
  assert.equal(res.objects.length, 1);
  assert.equal(res.objects[0].id, 'sh1');
  assert.equal(res.strokes.length, 1);
  assert.deepEqual(
    res.strokes[0].points.map((p) => p.x),
    [10, 25]
  );
});

test('hitTestStroke and hitTestObject accurately detect hits', () => {
  const stroke: Stroke = {
    id: 's1',
    penType: 'pen',
    color: '#000',
    size: 4,
    opacity: 1,
    createdAt: 1,
    points: [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
    ],
  };
  assert.equal(hitTestStroke(stroke, { x: 50, y: 4 }), true);
  assert.equal(hitTestStroke(stroke, { x: 50, y: 30 }), false);

  const shape: BoardObject = {
    id: 'rect1',
    kind: 'shape',
    shapeType: 'rectangle',
    x: 20,
    y: 20,
    width: 100,
    height: 60,
    strokeColor: '#000',
    fillColor: 'transparent',
    strokeWidth: 2,
  };
  assert.equal(hitTestObject(shape, { x: 70, y: 50 }), true);
  assert.equal(hitTestObject(shape, { x: 200, y: 200 }), false);
});

test('getCombinedBounds and scaleObjectInBounds preserve geometry cleanly', () => {
  const shape: BoardObject = {
    id: 'sh1',
    kind: 'shape',
    shapeType: 'triangle',
    x: 100,
    y: 100,
    width: 100,
    height: 100,
    strokeColor: '#000',
    fillColor: 'transparent',
    strokeWidth: 3,
  };
  const bounds = getCombinedBounds([shape], [], ['sh1'], []);
  assert.deepEqual(bounds, { x: 100, y: 100, width: 100, height: 100 });
  const scaled = scaleObjectInBounds(shape, bounds!, {
    x: 100,
    y: 100,
    width: 200,
    height: 150,
  });
  assert.equal(scaled.width, 200);
  assert.equal(scaled.height, 150);
});

test('computeArrowEndAngle points along final approach direction (top-to-bottom and winding paths)', () => {
  // Top-to-bottom drag -> downward (+PI/2)
  const downAngle = computeArrowEndAngle([
    { x: 100, y: 50 },
    { x: 100, y: 120 },
    { x: 100, y: 200 },
  ]);
  assert.ok(Math.abs(downAngle - Math.PI / 2) < 1e-6);

  // Winding/twisted path finishing toward the left (PI)
  const windingPoints = [
    { x: 100, y: 100 },
    { x: 150, y: 50 },
    { x: 200, y: 120 },
    { x: 160, y: 160 },
    { x: 130, y: 160 },
  ];
  const leftAngle = computeArrowEndAngle(windingPoints);
  assert.ok(Math.abs(Math.abs(leftAngle) - Math.PI) < 1e-6);
});

test('freehand arrow ShapeObject supports path hit testing, translation, and scaling', () => {
  const pts = [
    { x: 100, y: 100 },
    { x: 140, y: 140 },
    { x: 180, y: 100 },
  ];
  const bounds = computeBoundsFromPoints(pts, 8);
  const arrow: ShapeObject = {
    id: 'arr1',
    kind: 'shape',
    shapeType: 'arrow',
    x: bounds.x,
    y: bounds.y,
    width: bounds.width,
    height: bounds.height,
    strokeColor: '#111827',
    fillColor: 'transparent',
    strokeWidth: 3,
    pathPoints: pts,
  };

  assert.equal(hitTestObject(arrow, { x: 140, y: 140 }), true);
  assert.equal(hitTestObject(arrow, { x: 300, y: 300 }), false);

  const moved = translateObject(arrow, 50, -20) as ShapeObject;
  assert.equal(moved.pathPoints?.[0].x, 150);
  assert.equal(moved.pathPoints?.[0].y, 80);

  const scaled = scaleObjectInBounds(arrow, bounds, {
    x: bounds.x,
    y: bounds.y,
    width: bounds.width * 2,
    height: bounds.height * 2,
  }) as ShapeObject;
  assert.ok(scaled.pathPoints![2].x > arrow.pathPoints![2].x);
});

test('rotateObject rotates boxed objects, lines, freehand arrows, and strokes while keeping SelectionFrame aligned', () => {
  const graph: GraphObject = {
    id: 'g1',
    kind: 'graph',
    graphType: 'bar',
    x: 100,
    y: 100,
    width: 200,
    height: 100,
    gridDensity: 24,
  };

  // Rotate graph by 90 degrees around its center (200, 150)
  const rotatedGraph = rotateObject(graph, { x: 200, y: 150 }, Math.PI / 2) as GraphObject;
  assert.ok(Math.abs((rotatedGraph.rotation ?? 0) - Math.PI / 2) < 1e-6);

  // Oriented SelectionFrame preserves unrotated local box + rotation angle
  const frame = getSelectionFrame([rotatedGraph], [], ['g1'], []);
  assert.ok(frame !== null);
  assert.ok(Math.abs(frame!.rotation - Math.PI / 2) < 1e-6);
  assert.equal(frame!.box.width, 200);
  assert.equal(frame!.box.height, 100);

  // Rotated AABB swaps width and height (100x200)
  const aabb = getObjectBounds(rotatedGraph);
  assert.ok(Math.abs(aabb.width - 100) < 1e-4);
  assert.ok(Math.abs(aabb.height - 200) < 1e-4);

  // Point at (200, 230) is inside the 90-degree rotated box (formerly width=200), outside original 200x100 box!
  assert.equal(hitTestObject(rotatedGraph, { x: 200, y: 230 }), true);
  assert.equal(pointInSelectionFrame({ x: 200, y: 230 }, frame!), true);

  // Rotation handle rotates cleanly to the right side (+90deg from top -> right of center)
  const rotHandle = getRotationHandlePosition(frame!, 1);
  assert.ok(rotHandle.x > 250);
  assert.ok(Math.abs(rotHandle.y - 150) < 1e-4);

  // Freehand stroke rotation rotates its points around the center
  const stroke: Stroke = {
    id: 's1',
    penType: 'pen',
    color: '#000',
    size: 4,
    opacity: 1,
    createdAt: 1,
    points: [
      { x: 100, y: 100 },
      { x: 200, y: 100 },
    ],
  };
  const rotatedStroke = rotateStroke(stroke, { x: 150, y: 100 }, Math.PI / 2);
  assert.ok(Math.abs(rotatedStroke.points[0].x - 150) < 1e-6);
  assert.ok(Math.abs(rotatedStroke.points[0].y - 50) < 1e-6);
  assert.ok(Math.abs(rotatedStroke.points[1].x - 150) < 1e-6);
  assert.ok(Math.abs(rotatedStroke.points[1].y - 150) < 1e-6);
});


