import type {
  BoardObject,
  LineObject,
  Point,
  Rect,
  Stroke,
  TextObject,
  ViewportTransform,
} from '../types/board';
import { fitFontSizeToBox, measureTextBox } from './textMetrics';

export const MIN_ZOOM = 0.25;
export const MAX_ZOOM = 4.0;

export function clampZoom(zoom: number): number {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));
}

/**
 * Converts screen (CSS pixel) coordinates into world (canvas) coordinates.
 */
export function screenToWorld(screen: Point, view: ViewportTransform): Point {
  return {
    x: (screen.x - view.panX) / view.zoom,
    y: (screen.y - view.panY) / view.zoom,
    pressure: screen.pressure,
  };
}

/**
 * Converts world (canvas) coordinates into screen (CSS pixel) coordinates.
 */
export function worldToScreen(world: Point, view: ViewportTransform): Point {
  return {
    x: world.x * view.zoom + view.panX,
    y: world.y * view.zoom + view.panY,
    pressure: world.pressure,
  };
}

/**
 * Zooms smoothly around a given screen anchor point without shifting the point under the cursor/fingers.
 */
export function zoomAtPoint(
  view: ViewportTransform,
  nextZoomRaw: number,
  screenAnchor: Point
): ViewportTransform {
  const nextZoom = clampZoom(nextZoomRaw);
  const worldBefore = screenToWorld(screenAnchor, view);
  return {
    zoom: nextZoom,
    panX: screenAnchor.x - worldBefore.x * nextZoom,
    panY: screenAnchor.y - worldBefore.y * nextZoom,
  };
}

/**
 * Computes new viewport transform from a two-finger pinch + pan gesture.
 */
export function computePinchTransform(
  prevP1: Point,
  prevP2: Point,
  currP1: Point,
  currP2: Point,
  prevView: ViewportTransform,
  sensitivity = 1
): ViewportTransform {
  const clampedSens = Math.max(0.25, Math.min(3, sensitivity));
  const prevDist = Math.hypot(prevP2.x - prevP1.x, prevP2.y - prevP1.y);
  const currDist = Math.hypot(currP2.x - currP1.x, currP2.y - currP1.y);

  const prevMid: Point = {
    x: (prevP1.x + prevP2.x) / 2,
    y: (prevP1.y + prevP2.y) / 2,
  };
  const currMid: Point = {
    x: (currP1.x + currP2.x) / 2,
    y: (currP1.y + currP2.y) / 2,
  };

  const rawScaleFactor = prevDist > 1 ? currDist / prevDist : 1;
  const adjustedScaleFactor = Math.pow(rawScaleFactor, clampedSens);
  const nextZoom = clampZoom(prevView.zoom * adjustedScaleFactor);

  const panMid: Point = {
    x: prevMid.x + (currMid.x - prevMid.x) * clampedSens,
    y: prevMid.y + (currMid.y - prevMid.y) * clampedSens,
  };

  // World point under previous midpoint maps to sensitivity-scaled midpoint
  const worldMid = screenToWorld(prevMid, prevView);
  return {
    zoom: nextZoom,
    panX: panMid.x - worldMid.x * nextZoom,
    panY: panMid.y - worldMid.y * nextZoom,
  };
}

export function normalizeRect(p1: Point, p2: Point): Rect {
  const x = Math.min(p1.x, p2.x);
  const y = Math.min(p1.y, p2.y);
  const width = Math.abs(p2.x - p1.x);
  const height = Math.abs(p2.y - p1.y);
  return { x, y, width, height };
}

export function pointInRect(pt: Point, rect: Rect, padding = 0): boolean {
  return (
    pt.x >= rect.x - padding &&
    pt.x <= rect.x + rect.width + padding &&
    pt.y >= rect.y - padding &&
    pt.y <= rect.y + rect.height + padding
  );
}

export function rectsIntersect(a: Rect, b: Rect): boolean {
  return (
    a.x <= b.x + b.width &&
    a.x + a.width >= b.x &&
    a.y <= b.y + b.height &&
    a.y + a.height >= b.y
  );
}

export function getStrokeBounds(stroke: Stroke): Rect {
  if (stroke.points.length === 0) {
    return { x: 0, y: 0, width: 0, height: 0 };
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of stroke.points) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  const pad = Math.max(4, stroke.size / 2);
  return {
    x: minX - pad,
    y: minY - pad,
    width: Math.max(8, maxX - minX + pad * 2),
    height: Math.max(8, maxY - minY + pad * 2),
  };
}

export function rotatePoint(pt: Point, center: Point, angleRad: number): Point {
  if (!angleRad) return pt;
  const cos = Math.cos(angleRad);
  const sin = Math.sin(angleRad);
  const dx = pt.x - center.x;
  const dy = pt.y - center.y;
  return {
    ...pt,
    x: center.x + dx * cos - dy * sin,
    y: center.y + dx * sin + dy * cos,
  };
}

export function isBoxedObject(obj: BoardObject): boolean {
  if (obj.kind === 'line') return false;
  if (obj.kind === 'shape' && obj.pathPoints && obj.pathPoints.length >= 2) return false;
  return true;
}

export function getEffectiveBoxRect(obj: BoardObject): Rect {
  if (obj.kind === 'text') {
    const measured = measureTextBox(obj.text, obj.fontSize, obj.width);
    return {
      x: obj.x,
      y: obj.y,
      width: Math.max(obj.width, measured.width),
      height: Math.max(obj.height, measured.height),
    };
  }
  return {
    x: obj.x,
    y: obj.y,
    width: obj.width,
    height: obj.height,
  };
}

export function getObjectCenter(obj: BoardObject): Point {
  if (obj.kind === 'line') {
    return { x: (obj.x1 + obj.x2) / 2, y: (obj.y1 + obj.y2) / 2 };
  }
  const box = getEffectiveBoxRect(obj);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

export function getObjectBounds(obj: BoardObject): Rect {
  if (obj.kind === 'line') {
    const minX = Math.min(obj.x1, obj.x2);
    const minY = Math.min(obj.y1, obj.y2);
    const maxX = Math.max(obj.x1, obj.x2);
    const maxY = Math.max(obj.y1, obj.y2);
    return {
      x: minX,
      y: minY,
      width: Math.max(12, maxX - minX),
      height: Math.max(12, maxY - minY),
    };
  }
  const box = getEffectiveBoxRect(obj);
  if (isBoxedObject(obj) && obj.rotation) {
    const center = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    const corners = [
      rotatePoint({ x: box.x, y: box.y }, center, obj.rotation),
      rotatePoint({ x: box.x + box.width, y: box.y }, center, obj.rotation),
      rotatePoint({ x: box.x + box.width, y: box.y + box.height }, center, obj.rotation),
      rotatePoint({ x: box.x, y: box.y + box.height }, center, obj.rotation),
    ];
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const c of corners) {
      if (c.x < minX) minX = c.x;
      if (c.y < minY) minY = c.y;
      if (c.x > maxX) maxX = c.x;
      if (c.y > maxY) maxY = c.y;
    }
    return {
      x: minX,
      y: minY,
      width: Math.max(12, maxX - minX),
      height: Math.max(12, maxY - minY),
    };
  }
  return box;
}

export function distanceToSegment(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(p.x - a.x, p.y - a.y);
  let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  const projX = a.x + t * dx;
  const projY = a.y + t * dy;
  return Math.hypot(p.x - projX, p.y - projY);
}

export function hitTestStroke(stroke: Stroke, pt: Point, tolerance = 10): boolean {
  const radius = Math.max(tolerance, stroke.size / 2 + 6);
  const pts = stroke.points;
  if (pts.length === 0) return false;
  if (pts.length === 1) {
    return Math.hypot(pt.x - pts[0].x, pt.y - pts[0].y) <= radius;
  }
  for (let i = 0; i < pts.length - 1; i++) {
    if (distanceToSegment(pt, pts[i], pts[i + 1]) <= radius) {
      return true;
    }
  }
  return false;
}

export function computeBoundsFromPoints(points: Point[], pad = 8): Rect {
  if (points.length === 0) {
    return { x: 0, y: 0, width: 24, height: 24 };
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of points) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  return {
    x: minX - pad,
    y: minY - pad,
    width: Math.max(24, maxX - minX + pad * 2),
    height: Math.max(24, maxY - minY + pad * 2),
  };
}

/**
 * Computes the tangent angle at the final release point of a freehand arrow stroke,
 * looking back slightly along the path to avoid single-pixel finger-lift jitter.
 */
export function computeArrowEndAngle(points: Point[]): number {
  if (points.length < 2) return 0;
  const end = points[points.length - 1];
  for (let i = points.length - 2; i >= 0; i--) {
    const p = points[i];
    const dist = Math.hypot(end.x - p.x, end.y - p.y);
    if (dist >= 12 || i === 0) {
      if (dist > 0.5) {
        return Math.atan2(end.y - p.y, end.x - p.x);
      }
    }
  }
  const prev = points[points.length - 2];
  return Math.atan2(end.y - prev.y, end.x - prev.x);
}

export function hitTestObject(obj: BoardObject, pt: Point, tolerance = 8): boolean {
  if (obj.kind === 'line') {
    return (
      distanceToSegment(pt, { x: obj.x1, y: obj.y1 }, { x: obj.x2, y: obj.y2 }) <=
      Math.max(tolerance, obj.strokeWidth / 2 + 8)
    );
  }
  if (obj.kind === 'shape' && obj.pathPoints && obj.pathPoints.length >= 2) {
    const hitTol = Math.max(tolerance, obj.strokeWidth / 2 + 10);
    for (let i = 0; i < obj.pathPoints.length - 1; i++) {
      if (distanceToSegment(pt, obj.pathPoints[i], obj.pathPoints[i + 1]) <= hitTol) {
        return true;
      }
    }
    return false;
  }
  if (isBoxedObject(obj) && obj.rotation) {
    const box = getEffectiveBoxRect(obj);
    const localPt = rotatePoint(pt, { x: box.x + box.width / 2, y: box.y + box.height / 2 }, -obj.rotation);
    return pointInRect(localPt, box, tolerance);
  }
  return pointInRect(pt, getObjectBounds(obj), tolerance);
}

export function pointInPolygon(pt: Point, polygon: Point[]): boolean {
  if (polygon.length < 3) return false;
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x;
    const yi = polygon[i].y;
    const xj = polygon[j].x;
    const yj = polygon[j].y;
    const intersect =
      yi > pt.y !== yj > pt.y &&
      pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Erases portions of strokes within `radius` of `center`, splitting strokes cleanly
 * when erased in the middle rather than deleting the entire stroke.
 */
export function eraseStrokesByCircle(
  strokes: Stroke[],
  center: Point,
  radius: number,
  createId: () => string
): { strokes: Stroke[]; changed: boolean } {
  let changed = false;
  const result: Stroke[] = [];

  for (const stroke of strokes) {
    const bounds = getStrokeBounds(stroke);
    const expanded: Rect = {
      x: bounds.x - radius,
      y: bounds.y - radius,
      width: bounds.width + radius * 2,
      height: bounds.height + radius * 2,
    };
    if (!pointInRect(center, expanded)) {
      result.push(stroke);
      continue;
    }

    const effRadius = radius + stroke.size * 0.25;
    let currentSegment: Point[] = [];
    const newSegments: Point[][] = [];
    let strokeHit = false;

    for (let i = 0; i < stroke.points.length; i++) {
      const p = stroke.points[i];
      const dist = Math.hypot(p.x - center.x, p.y - center.y);
      const hitSeg =
        i > 0 && distanceToSegment(center, stroke.points[i - 1], p) <= effRadius;

      if (dist <= effRadius || hitSeg) {
        strokeHit = true;
        if (currentSegment.length >= 2) {
          newSegments.push(currentSegment);
        }
        currentSegment = [];
        if (dist > effRadius) {
          currentSegment.push(p);
        }
      } else {
        currentSegment.push(p);
      }
    }

    if (currentSegment.length >= 2 || (!strokeHit && currentSegment.length === 1)) {
      newSegments.push(currentSegment);
    }

    if (!strokeHit) {
      result.push(stroke);
    } else {
      changed = true;
      for (let sIdx = 0; sIdx < newSegments.length; sIdx++) {
        result.push({
          ...stroke,
          id: sIdx === 0 ? stroke.id : createId(),
          points: newSegments[sIdx],
        });
      }
    }
  }

  return { strokes: result, changed };
}

/**
 * Erases points/segments of strokes inside `rect`, and removes objects intersecting `rect`.
 */
export function eraseInSelectedArea(
  strokes: Stroke[],
  objects: BoardObject[],
  rect: Rect,
  createId: () => string
): { strokes: Stroke[]; objects: BoardObject[]; changed: boolean } {
  let changed = false;
  const nextStrokes: Stroke[] = [];

  for (const stroke of strokes) {
    if (!rectsIntersect(getStrokeBounds(stroke), rect)) {
      nextStrokes.push(stroke);
      continue;
    }

    let currentSegment: Point[] = [];
    const segments: Point[][] = [];
    let strokeModified = false;

    for (const p of stroke.points) {
      if (pointInRect(p, rect)) {
        strokeModified = true;
        if (currentSegment.length >= 2) {
          segments.push(currentSegment);
        }
        currentSegment = [];
      } else {
        currentSegment.push(p);
      }
    }
    if (currentSegment.length >= 2) {
      segments.push(currentSegment);
    }

    if (!strokeModified) {
      // Whole stroke bounds overlapped rect, check if center is inside
      nextStrokes.push(stroke);
    } else {
      changed = true;
      for (let i = 0; i < segments.length; i++) {
        nextStrokes.push({
          ...stroke,
          id: i === 0 ? stroke.id : createId(),
          points: segments[i],
        });
      }
    }
  }

  const nextObjects = objects.filter((obj) => {
    const inside = rectsIntersect(getObjectBounds(obj), rect);
    if (inside) changed = true;
    return !inside;
  });

  return { strokes: nextStrokes, objects: nextObjects, changed };
}

export function getCombinedBounds(
  objects: BoardObject[],
  strokes: Stroke[],
  selectedObjectIds: string[],
  selectedStrokeIds: string[]
): Rect | null {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let found = false;

  for (const obj of objects) {
    if (!selectedObjectIds.includes(obj.id)) continue;
    const b = getObjectBounds(obj);
    found = true;
    minX = Math.min(minX, b.x);
    minY = Math.min(minY, b.y);
    maxX = Math.max(maxX, b.x + b.width);
    maxY = Math.max(maxY, b.y + b.height);
  }

  for (const stroke of strokes) {
    if (!selectedStrokeIds.includes(stroke.id)) continue;
    const b = getStrokeBounds(stroke);
    found = true;
    minX = Math.min(minX, b.x);
    minY = Math.min(minY, b.y);
    maxX = Math.max(maxX, b.x + b.width);
    maxY = Math.max(maxY, b.y + b.height);
  }

  if (!found) return null;
  return {
    x: minX,
    y: minY,
    width: Math.max(12, maxX - minX),
    height: Math.max(12, maxY - minY),
  };
}

export function translateObject(obj: BoardObject, dx: number, dy: number): BoardObject {
  if (obj.kind === 'line') {
    const line: LineObject = {
      ...obj,
      x: obj.x + dx,
      y: obj.y + dy,
      x1: obj.x1 + dx,
      y1: obj.y1 + dy,
      x2: obj.x2 + dx,
      y2: obj.y2 + dy,
    };
    return line;
  }
  if (obj.kind === 'shape' && obj.pathPoints) {
    return {
      ...obj,
      x: obj.x + dx,
      y: obj.y + dy,
      pathPoints: obj.pathPoints.map((p) => ({ ...p, x: p.x + dx, y: p.y + dy })),
    };
  }
  return {
    ...obj,
    x: obj.x + dx,
    y: obj.y + dy,
  };
}

export function translateStroke(stroke: Stroke, dx: number, dy: number): Stroke {
  return {
    ...stroke,
    points: stroke.points.map((p) => ({ ...p, x: p.x + dx, y: p.y + dy })),
  };
}

export function scaleStrokeInBounds(
  stroke: Stroke,
  oldBounds: Rect,
  newBounds: Rect
): Stroke {
  const scaleX = oldBounds.width > 1 ? newBounds.width / oldBounds.width : 1;
  const scaleY = oldBounds.height > 1 ? newBounds.height / oldBounds.height : 1;
  return {
    ...stroke,
    points: stroke.points.map((p) => ({
      ...p,
      x: newBounds.x + (p.x - oldBounds.x) * scaleX,
      y: newBounds.y + (p.y - oldBounds.y) * scaleY,
    })),
  };
}

export function scaleObjectInBounds(
  obj: BoardObject,
  oldBounds: Rect,
  newBounds: Rect
): BoardObject {
  const scaleX = oldBounds.width > 1 ? newBounds.width / oldBounds.width : 1;
  const scaleY = oldBounds.height > 1 ? newBounds.height / oldBounds.height : 1;

  if (obj.kind === 'line') {
    const nx1 = newBounds.x + (obj.x1 - oldBounds.x) * scaleX;
    const ny1 = newBounds.y + (obj.y1 - oldBounds.y) * scaleY;
    const nx2 = newBounds.x + (obj.x2 - oldBounds.x) * scaleX;
    const ny2 = newBounds.y + (obj.y2 - oldBounds.y) * scaleY;
    return {
      ...obj,
      x1: nx1,
      y1: ny1,
      x2: nx2,
      y2: ny2,
      x: Math.min(nx1, nx2),
      y: Math.min(ny1, ny2),
      width: Math.max(12, Math.abs(nx2 - nx1)),
      height: Math.max(12, Math.abs(ny2 - ny1)),
    };
  }

  const nextX = newBounds.x + (obj.x - oldBounds.x) * scaleX;
  const nextY = newBounds.y + (obj.y - oldBounds.y) * scaleY;
  const nextW = Math.max(24, obj.width * scaleX);
  const nextH = Math.max(24, obj.height * scaleY);

  if (obj.kind === 'text') {
    const nextFontSize = fitFontSizeToBox(obj.text, nextW, nextH);
    const measured = measureTextBox(obj.text, nextFontSize, nextW);
    const textObj: TextObject = {
      ...obj,
      x: nextX,
      y: nextY,
      width: Math.max(nextW, measured.width),
      height: Math.max(nextH, measured.height),
      fontSize: nextFontSize,
    };
    return textObj;
  }

  if (obj.kind === 'shape' && obj.pathPoints) {
    return {
      ...obj,
      x: nextX,
      y: nextY,
      width: nextW,
      height: nextH,
      pathPoints: obj.pathPoints.map((p) => ({
        ...p,
        x: newBounds.x + (p.x - oldBounds.x) * scaleX,
        y: newBounds.y + (p.y - oldBounds.y) * scaleY,
      })),
    };
  }

  return {
    ...obj,
    x: nextX,
    y: nextY,
    width: nextW,
    height: nextH,
  };
}

export function rotateStroke(stroke: Stroke, center: Point, deltaRad: number): Stroke {
  return {
    ...stroke,
    points: stroke.points.map((p) => rotatePoint(p, center, deltaRad)),
  };
}

export function rotateObject(obj: BoardObject, center: Point, deltaRad: number): BoardObject {
  if (obj.kind === 'line') {
    const p1 = rotatePoint({ x: obj.x1, y: obj.y1 }, center, deltaRad);
    const p2 = rotatePoint({ x: obj.x2, y: obj.y2 }, center, deltaRad);
    return {
      ...obj,
      x1: p1.x,
      y1: p1.y,
      x2: p2.x,
      y2: p2.y,
      x: Math.min(p1.x, p2.x),
      y: Math.min(p1.y, p2.y),
      width: Math.max(12, Math.abs(p2.x - p1.x)),
      height: Math.max(12, Math.abs(p2.y - p1.y)),
    };
  }

  if (obj.kind === 'shape' && obj.pathPoints && obj.pathPoints.length >= 2) {
    const nextPts = obj.pathPoints.map((p) => rotatePoint(p, center, deltaRad));
    const bounds = computeBoundsFromPoints(nextPts, 8);
    return {
      ...obj,
      x: bounds.x,
      y: bounds.y,
      width: bounds.width,
      height: bounds.height,
      pathPoints: nextPts,
    };
  }

  const objCenter = getObjectCenter(obj);
  const rotatedCenter = rotatePoint(objCenter, center, deltaRad);
  return {
    ...obj,
    x: rotatedCenter.x - obj.width / 2,
    y: rotatedCenter.y - obj.height / 2,
    rotation: (obj.rotation ?? 0) + deltaRad,
  };
}

export interface SelectionFrame {
  box: Rect;
  center: Point;
  rotation: number;
  aabb: Rect;
}

export function getSelectionFrame(
  objects: BoardObject[],
  strokes: Stroke[],
  selectedObjectIds: string[],
  selectedStrokeIds: string[]
): SelectionFrame | null {
  if (selectedObjectIds.length === 1 && selectedStrokeIds.length === 0) {
    const single = objects.find((o) => o.id === selectedObjectIds[0]);
    if (single && isBoxedObject(single)) {
      const box = getEffectiveBoxRect(single);
      return {
        box,
        center: { x: box.x + box.width / 2, y: box.y + box.height / 2 },
        rotation: single.rotation ?? 0,
        aabb: getObjectBounds(single),
      };
    }
  }

  const aabb = getCombinedBounds(objects, strokes, selectedObjectIds, selectedStrokeIds);
  if (!aabb) return null;
  return {
    box: aabb,
    center: { x: aabb.x + aabb.width / 2, y: aabb.y + aabb.height / 2 },
    rotation: 0,
    aabb,
  };
}

export function getRotationHandlePosition(frame: SelectionFrame, zoom: number): Point {
  const stemOffset = 28 / Math.max(0.25, zoom);
  const localHandle: Point = {
    x: frame.center.x,
    y: frame.box.y - stemOffset,
  };
  return rotatePoint(localHandle, frame.center, frame.rotation);
}

export function pointInSelectionFrame(
  pt: Point,
  frame: SelectionFrame,
  padding = 0
): boolean {
  const localPt = frame.rotation
    ? rotatePoint(pt, frame.center, -frame.rotation)
    : pt;
  return pointInRect(localPt, frame.box, padding);
}

