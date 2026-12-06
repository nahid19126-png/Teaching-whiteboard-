import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Copy, Grid3x3, Pencil, RotateCw, Trash2 } from 'lucide-react';
import type {
  ActiveTool,
  BoardObject,
  BoardPage,
  EraserSettings,
  GraphObject,
  LaserStroke,
  LineKind,
  LineObject,
  PenSettings,
  Point,
  Rect,
  SelectionState,
  ShapeKind,
  ShapeObject,
  Stroke,
  ViewportTransform,
} from '../types/board';
import { renderPageScene } from '../utils/boardRenderer';
import {
  computeBoundsFromPoints,
  computePinchTransform,
  eraseInSelectedArea,
  eraseStrokesByCircle,
  getObjectBounds,
  getRotationHandlePosition,
  getSelectionFrame,
  getStrokeBounds,
  hitTestObject,
  hitTestStroke,
  normalizeRect,
  pointInPolygon,
  pointInSelectionFrame,
  rectsIntersect,
  rotateObject,
  rotatePoint,
  rotateStroke,
  scaleObjectInBounds,
  scaleStrokeInBounds,
  screenToWorld,
  translateObject,
  translateStroke,
  zoomAtPoint,
  type SelectionFrame,
} from '../utils/geometry';
import { computeResizedTextObject } from '../utils/textMetrics';

type HandleKind = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

interface BoardCanvasProps {
  page: BoardPage;
  view: ViewportTransform;
  activeTool: ActiveTool;
  penSettings: PenSettings;
  eraserSettings: EraserSettings;
  activeLineKind: LineKind;
  activeShapeKind: ShapeKind;
  selection: SelectionState;
  hasOpenOverlay: boolean;
  pinchSensitivity?: number;
  rulerGuideEnabled?: boolean;
  drawingLocked?: boolean;
  createId: () => string;
  onViewChange: (next: ViewportTransform) => void;
  onDismissOverlays: () => void;
  onCommitPageMutation: (
    updater: (prev: BoardPage) => BoardPage,
    recordHistory?: boolean
  ) => void;
  onSelectionChange: (next: SelectionState) => void;
  onRotateSelected: (deltaRad: number) => void;
  onDuplicateSelected: () => void;
  onDeleteSelected: () => void;
  onEditTextObject: (objId: string) => void;
  onUpdateGridDensity: (objId: string, density: number) => void;
}

export const BoardCanvas: React.FC<BoardCanvasProps> = ({
  page,
  view,
  activeTool,
  penSettings,
  eraserSettings,
  activeLineKind,
  activeShapeKind,
  selection,
  hasOpenOverlay,
  pinchSensitivity = 1,
  rulerGuideEnabled = false,
  drawingLocked = false,
  createId,
  onViewChange,
  onDismissOverlays,
  onCommitPageMutation,
  onSelectionChange,
  onRotateSelected,
  onDuplicateSelected,
  onDeleteSelected,
  onEditTextObject,
  onUpdateGridDensity,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [canvasSize, setCanvasSize] = useState({ width: 1200, height: 800 });

  // Refs for 60fps interactive gestures without React re-render lag
  const activePointersRef = useRef<Map<number, Point>>(new Map());
  const prevPinchPairRef = useRef<[Point, Point] | null>(null);
  const isPinchingRef = useRef(false);
  const viewRef = useRef(view);
  viewRef.current = view;

  const pinchSensitivityRef = useRef(pinchSensitivity);
  pinchSensitivityRef.current = pinchSensitivity;

  const pageRef = useRef(page);
  pageRef.current = page;

  const activeStrokeRef = useRef<Stroke | null>(null);
  const strokeStartedAtRef = useRef<number>(0);
  const laserStrokesRef = useRef<LaserStroke[]>([]);
  const previewLineRef = useRef<LineObject | null>(null);
  const previewShapeRef = useRef<ShapeObject | null>(null);
  const shapePathPointsRef = useRef<Point[]>([]);
  const marqueeRectRef = useRef<Rect | null>(null);
  const eraseRectRef = useRef<Rect | null>(null);
  const lassoPointsRef = useRef<Point[]>([]);
  const dragStartWorldRef = useRef<Point | null>(null);

  // Selection move / resize / rotate state
  const selectionActionRef = useRef<{
    mode: 'move' | 'resize' | 'rotate';
    handle?: HandleKind;
    startWorld: Point;
    initialBounds: Rect;
    initialCenter: Point;
    frameRotation: number;
    startAngleRad: number;
    initialObjects: BoardObject[];
    initialStrokes: Stroke[];
    moved: boolean;
  } | null>(null);
  const activeRotationDegRef = useRef<number | null>(null);

  // Normal eraser continuous snapshot tracking
  const eraserWorkingStrokesRef = useRef<Stroke[] | null>(null);
  const eraserChangedRef = useRef(false);

  // Middle mouse / Spacebar pan
  const isSpacePanningRef = useRef(false);
  const spaceDownRef = useRef(false);
  const lastPanScreenRef = useRef<Point | null>(null);

  // Render trigger counter
  const rafIdRef = useRef<number | null>(null);

  const drawNow = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const width = canvasSize.width;
    const height = canvasSize.height;
    if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    }

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const now = Date.now();
    // Prune expired laser strokes
    if (laserStrokesRef.current.length > 0) {
      laserStrokesRef.current = laserStrokesRef.current.filter((ls) => ls.expiresAt > now);
    }

    const displayPage: BoardPage =
      eraserWorkingStrokesRef.current !== null
        ? { ...pageRef.current, strokes: eraserWorkingStrokesRef.current }
        : pageRef.current;

    renderPageScene(ctx, width, height, displayPage, viewRef.current, {
      activeStroke: activeStrokeRef.current,
      laserStrokes: laserStrokesRef.current,
      selection,
      activeRotationDeg: activeRotationDegRef.current,
      marqueeRect: marqueeRectRef.current,
      eraseRect: eraseRectRef.current,
      lassoPoints: lassoPointsRef.current,
      previewLine: previewLineRef.current,
      previewShape: previewShapeRef.current,
      rulerGuideEnabled,
      now,
      onImageLoad: () => requestDraw(),
    });

    ctx.restore();
  }, [canvasSize.height, canvasSize.width, rulerGuideEnabled, selection]);

  const requestDraw = useCallback(() => {
    if (rafIdRef.current !== null) return;
    rafIdRef.current = requestAnimationFrame(() => {
      rafIdRef.current = null;
      drawNow();
      if (laserStrokesRef.current.length > 0) {
        requestDraw();
      }
    });
  }, [drawNow]);

  useEffect(() => {
    requestDraw();
  }, [page, view, selection, canvasSize, rulerGuideEnabled, requestDraw]);

  // Keep canvas size synced to viewport
  useEffect(() => {
    const updateSize = () => {
      setCanvasSize({
        width: window.innerWidth,
        height: window.innerHeight,
      });
    };
    updateSize();
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, []);

  // Spacebar pan support on desktop keyboards
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
        spaceDownRef.current = true;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        spaceDownRef.current = false;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  const getResizeHandleAt = (worldPt: Point, bounds: Rect): HandleKind | null => {
    const tol = 14 / viewRef.current.zoom;
    const handles: Array<{ kind: HandleKind; x: number; y: number }> = [
      { kind: 'nw', x: bounds.x, y: bounds.y },
      { kind: 'n', x: bounds.x + bounds.width / 2, y: bounds.y },
      { kind: 'ne', x: bounds.x + bounds.width, y: bounds.y },
      { kind: 'e', x: bounds.x + bounds.width, y: bounds.y + bounds.height / 2 },
      { kind: 'se', x: bounds.x + bounds.width, y: bounds.y + bounds.height },
      { kind: 's', x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height },
      { kind: 'sw', x: bounds.x, y: bounds.y + bounds.height },
      { kind: 'w', x: bounds.x, y: bounds.y + bounds.height / 2 },
    ];
    for (const h of handles) {
      if (Math.hypot(worldPt.x - h.x, worldPt.y - h.y) <= tol) {
        return h.kind;
      }
    }
    return null;
  };

  const computeResizedBounds = (
    initial: Rect,
    handle: HandleKind,
    dx: number,
    dy: number
  ): Rect => {
    let { x, y, width, height } = initial;
    const minSize = 24;
    if (handle.includes('w')) {
      const nextW = Math.max(minSize, width - dx);
      x = x + (width - nextW);
      width = nextW;
    }
    if (handle.includes('e')) {
      width = Math.max(minSize, width + dx);
    }
    if (handle.includes('n')) {
      const nextH = Math.max(minSize, height - dy);
      y = y + (height - nextH);
      height = nextH;
    }
    if (handle.includes('s')) {
      height = Math.max(minSize, height + dy);
    }
    return { x, y, width, height };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    // If an overlay panel (PenPanel, EraserPanel, ZoomPopover, PageDrawer) is open, tap outside closes it cleanly
    if (hasOpenOverlay) {
      onDismissOverlays();
      return;
    }

    e.currentTarget.setPointerCapture(e.pointerId);
    const screenPt: Point = {
      x: e.clientX,
      y: e.clientY,
      pressure: e.pressure || 0.5,
    };
    activePointersRef.current.set(e.pointerId, screenPt);

    // Hands-Free Two-Finger Gesture Activation:
    // Works anytime even while a Pen/Eraser is selected without resetting Pen Color/Size!
    if (activePointersRef.current.size >= 2) {
      isPinchingRef.current = true;
      const pts = Array.from(activePointersRef.current.values());
      prevPinchPairRef.current = [pts[0], pts[1]];

      // Discard accidental micro-dot if 1st finger just landed <140ms ago
      if (activeStrokeRef.current && Date.now() - strokeStartedAtRef.current < 160) {
        activeStrokeRef.current = null;
        requestDraw();
      }
      return;
    }

    // Middle-click or Spacebar pan on desktop
    if (e.button === 1 || spaceDownRef.current) {
      isSpacePanningRef.current = true;
      lastPanScreenRef.current = screenPt;
      return;
    }

    if (e.button !== 0 && e.pointerType === 'mouse') return;

    const worldPt = screenToWorld(screenPt, viewRef.current);

    if (drawingLocked && activeTool === 'pen') {
      return;
    }

    if (activeTool === 'pen') {
      strokeStartedAtRef.current = Date.now();
      const newStroke: Stroke = {
        id: createId(),
        penType: penSettings.penType,
        color: penSettings.color,
        size: penSettings.size,
        opacity: penSettings.opacity,
        points: [worldPt],
        createdAt: Date.now(),
      };
      activeStrokeRef.current = newStroke;
      requestDraw();
      return;
    }

    if (activeTool === 'eraser') {
      if (eraserSettings.mode === 'normal') {
        eraserWorkingStrokesRef.current = pageRef.current.strokes;
        eraserChangedRef.current = false;
        const res = eraseStrokesByCircle(
          eraserWorkingStrokesRef.current,
          worldPt,
          eraserSettings.size / 2,
          createId
        );
        if (res.changed) {
          eraserWorkingStrokesRef.current = res.strokes;
          eraserChangedRef.current = true;
        }
        requestDraw();
      } else {
        dragStartWorldRef.current = worldPt;
        eraseRectRef.current = { x: worldPt.x, y: worldPt.y, width: 0, height: 0 };
        requestDraw();
      }
      return;
    }

    if (activeTool === 'line-draw') {
      dragStartWorldRef.current = worldPt;
      previewLineRef.current = {
        id: createId(),
        kind: 'line',
        lineType: activeLineKind,
        x1: worldPt.x,
        y1: worldPt.y,
        x2: worldPt.x,
        y2: worldPt.y,
        x: worldPt.x,
        y: worldPt.y,
        width: 0,
        height: 0,
        strokeColor: penSettings.color,
        strokeWidth: Math.max(2, Math.min(8, penSettings.size)),
      };
      requestDraw();
      return;
    }

    if (activeTool === 'shape-draw') {
      const strokeColor =
        pageRef.current.background === 'black' && penSettings.color === '#111827'
          ? '#f8fafc'
          : penSettings.color;
      const strokeWidth = Math.max(2.5, Math.min(8, penSettings.size));

      if (activeShapeKind === 'arrow') {
        shapePathPointsRef.current = [worldPt];
        previewShapeRef.current = {
          id: createId(),
          kind: 'shape',
          shapeType: 'arrow',
          x: worldPt.x,
          y: worldPt.y,
          width: 0,
          height: 0,
          strokeColor,
          fillColor: 'transparent',
          strokeWidth,
          pathPoints: [worldPt],
        };
      } else {
        dragStartWorldRef.current = worldPt;
        previewShapeRef.current = {
          id: createId(),
          kind: 'shape',
          shapeType: activeShapeKind,
          x: worldPt.x,
          y: worldPt.y,
          width: 0,
          height: 0,
          strokeColor,
          fillColor: 'transparent',
          strokeWidth,
        };
      }
      requestDraw();
      return;
    }

    if (activeTool === 'select' || activeTool === 'rect-select' || activeTool === 'lasso-select') {
      const currentFrame = getSelectionFrame(
        pageRef.current.objects,
        pageRef.current.strokes,
        selection.objectIds,
        selection.strokeIds
      );

      if (currentFrame) {
        // 0) Check circular rotation handle above top-center of box
        const rotHandle = getRotationHandlePosition(currentFrame, viewRef.current.zoom);
        const rotTol = 16 / viewRef.current.zoom;
        if (Math.hypot(worldPt.x - rotHandle.x, worldPt.y - rotHandle.y) <= rotTol) {
          const startAngleRad = Math.atan2(
            worldPt.y - currentFrame.center.y,
            worldPt.x - currentFrame.center.x
          );
          selectionActionRef.current = {
            mode: 'rotate',
            startWorld: worldPt,
            initialBounds: currentFrame.box,
            initialCenter: currentFrame.center,
            frameRotation: currentFrame.rotation,
            startAngleRad,
            initialObjects: pageRef.current.objects.filter((o) =>
              selection.objectIds.includes(o.id)
            ),
            initialStrokes: pageRef.current.strokes.filter((s) =>
              selection.strokeIds.includes(s.id)
            ),
            moved: false,
          };
          const initialDeg = Math.round((currentFrame.rotation * 180) / Math.PI);
          activeRotationDegRef.current = ((initialDeg % 360) + 360) % 360;
          requestDraw();
          return;
        }

        // 1) Check resize handles in oriented local coordinates
        const localWorldPt = currentFrame.rotation
          ? rotatePoint(worldPt, currentFrame.center, -currentFrame.rotation)
          : worldPt;
        const handle = getResizeHandleAt(localWorldPt, currentFrame.box);
        if (handle) {
          selectionActionRef.current = {
            mode: 'resize',
            handle,
            startWorld: worldPt,
            initialBounds: currentFrame.box,
            initialCenter: currentFrame.center,
            frameRotation: currentFrame.rotation,
            startAngleRad: 0,
            initialObjects: pageRef.current.objects.filter((o) =>
              selection.objectIds.includes(o.id)
            ),
            initialStrokes: pageRef.current.strokes.filter((s) =>
              selection.strokeIds.includes(s.id)
            ),
            moved: false,
          };
          return;
        }

        // 2) Check click inside existing selection box -> Move
        if (pointInSelectionFrame(worldPt, currentFrame, 6 / viewRef.current.zoom)) {
          selectionActionRef.current = {
            mode: 'move',
            startWorld: worldPt,
            initialBounds: currentFrame.box,
            initialCenter: currentFrame.center,
            frameRotation: currentFrame.rotation,
            startAngleRad: 0,
            initialObjects: pageRef.current.objects.filter((o) =>
              selection.objectIds.includes(o.id)
            ),
            initialStrokes: pageRef.current.strokes.filter((s) =>
              selection.strokeIds.includes(s.id)
            ),
            moved: false,
          };
          return;
        }
      }

      if (activeTool === 'rect-select') {
        onSelectionChange({ objectIds: [], strokeIds: [] });
        dragStartWorldRef.current = worldPt;
        marqueeRectRef.current = { x: worldPt.x, y: worldPt.y, width: 0, height: 0 };
        requestDraw();
        return;
      }

      if (activeTool === 'lasso-select') {
        onSelectionChange({ objectIds: [], strokeIds: [] });
        lassoPointsRef.current = [worldPt];
        requestDraw();
        return;
      }

      // 3) Select & Move single tap hit test (topmost stroke first, then topmost object)
      const hitTol = 12 / viewRef.current.zoom;
      let hitStroke: Stroke | null = null;
      for (let i = pageRef.current.strokes.length - 1; i >= 0; i--) {
        if (hitTestStroke(pageRef.current.strokes[i], worldPt, hitTol)) {
          hitStroke = pageRef.current.strokes[i];
          break;
        }
      }

      if (hitStroke) {
        const nextSel: SelectionState = { objectIds: [], strokeIds: [hitStroke.id] };
        onSelectionChange(nextSel);
        const b = getStrokeBounds(hitStroke);
        selectionActionRef.current = {
          mode: 'move',
          startWorld: worldPt,
          initialBounds: b,
          initialCenter: { x: b.x + b.width / 2, y: b.y + b.height / 2 },
          frameRotation: 0,
          startAngleRad: 0,
          initialObjects: [],
          initialStrokes: [hitStroke],
          moved: false,
        };
        return;
      }

      let hitObj: BoardObject | null = null;
      for (let i = pageRef.current.objects.length - 1; i >= 0; i--) {
        if (hitTestObject(pageRef.current.objects[i], worldPt, hitTol)) {
          hitObj = pageRef.current.objects[i];
          break;
        }
      }

      if (hitObj) {
        const nextSel: SelectionState = { objectIds: [hitObj.id], strokeIds: [] };
        onSelectionChange(nextSel);
        const b = getObjectBounds(hitObj);
        selectionActionRef.current = {
          mode: 'move',
          startWorld: worldPt,
          initialBounds: b,
          initialCenter: { x: b.x + b.width / 2, y: b.y + b.height / 2 },
          frameRotation: 0,
          startAngleRad: 0,
          initialObjects: [hitObj],
          initialStrokes: [],
          moved: false,
        };
        return;
      }

      // Clicked empty canvas: clear selection
      onSelectionChange({ objectIds: [], strokeIds: [] });
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!activePointersRef.current.has(e.pointerId)) return;

    const screenPt: Point = {
      x: e.clientX,
      y: e.clientY,
      pressure: e.pressure || 0.5,
    };
    activePointersRef.current.set(e.pointerId, screenPt);

    // Two-finger Pinch-Zoom & Pan (Hands-Free Mode)
    if (isPinchingRef.current && activePointersRef.current.size >= 2) {
      const pts = Array.from(activePointersRef.current.values());
      const currPair: [Point, Point] = [pts[0], pts[1]];
      if (prevPinchPairRef.current) {
        const nextView = computePinchTransform(
          prevPinchPairRef.current[0],
          prevPinchPairRef.current[1],
          currPair[0],
          currPair[1],
          viewRef.current,
          pinchSensitivityRef.current
        );
        onViewChange(nextView);
      }
      prevPinchPairRef.current = currPair;
      return;
    }

    if (isSpacePanningRef.current && lastPanScreenRef.current) {
      const dx = screenPt.x - lastPanScreenRef.current.x;
      const dy = screenPt.y - lastPanScreenRef.current.y;
      lastPanScreenRef.current = screenPt;
      onViewChange({
        ...viewRef.current,
        panX: viewRef.current.panX + dx,
        panY: viewRef.current.panY + dy,
      });
      return;
    }

    const worldPt = screenToWorld(screenPt, viewRef.current);

    if (activeTool === 'pen' && activeStrokeRef.current) {
      const pts = activeStrokeRef.current.points;
      const last = pts[pts.length - 1];
      if (!last || Math.hypot(worldPt.x - last.x, worldPt.y - last.y) >= 1.5) {
        pts.push(worldPt);
        requestDraw();
      }
      return;
    }

    if (activeTool === 'eraser') {
      if (eraserSettings.mode === 'normal' && eraserWorkingStrokesRef.current) {
        const res = eraseStrokesByCircle(
          eraserWorkingStrokesRef.current,
          worldPt,
          eraserSettings.size / 2,
          createId
        );
        if (res.changed) {
          eraserWorkingStrokesRef.current = res.strokes;
          eraserChangedRef.current = true;
          requestDraw();
        }
      } else if (eraserSettings.mode === 'area' && dragStartWorldRef.current) {
        eraseRectRef.current = normalizeRect(dragStartWorldRef.current, worldPt);
        requestDraw();
      }
      return;
    }

    if (activeTool === 'line-draw' && previewLineRef.current && dragStartWorldRef.current) {
      const start = dragStartWorldRef.current;
      previewLineRef.current = {
        ...previewLineRef.current,
        x1: start.x,
        y1: start.y,
        x2: worldPt.x,
        y2: worldPt.y,
        x: Math.min(start.x, worldPt.x),
        y: Math.min(start.y, worldPt.y),
        width: Math.abs(worldPt.x - start.x),
        height: Math.abs(worldPt.y - start.y),
      };
      requestDraw();
      return;
    }

    if (activeTool === 'shape-draw' && previewShapeRef.current) {
      if (activeShapeKind === 'arrow') {
        const pts = shapePathPointsRef.current;
        const last = pts[pts.length - 1];
        if (!last || Math.hypot(worldPt.x - last.x, worldPt.y - last.y) >= 2.5) {
          pts.push(worldPt);
          const bounds = computeBoundsFromPoints(pts, 8);
          previewShapeRef.current = {
            ...previewShapeRef.current,
            x: bounds.x,
            y: bounds.y,
            width: bounds.width,
            height: bounds.height,
            pathPoints: [...pts],
          };
          requestDraw();
        }
      } else if (dragStartWorldRef.current) {
        const rect = normalizeRect(dragStartWorldRef.current, worldPt);
        previewShapeRef.current = {
          ...previewShapeRef.current,
          x: rect.x,
          y: rect.y,
          width: rect.width,
          height: rect.height,
        };
        requestDraw();
      }
      return;
    }

    if (marqueeRectRef.current && dragStartWorldRef.current) {
      marqueeRectRef.current = normalizeRect(dragStartWorldRef.current, worldPt);
      requestDraw();
      return;
    }

    if (activeTool === 'lasso-select' && lassoPointsRef.current.length > 0) {
      lassoPointsRef.current.push(worldPt);
      requestDraw();
      return;
    }

    if (selectionActionRef.current) {
      const action = selectionActionRef.current;
      const dx = worldPt.x - action.startWorld.x;
      const dy = worldPt.y - action.startWorld.y;

      if (action.mode === 'rotate') {
        const currAngle = Math.atan2(
          worldPt.y - action.initialCenter.y,
          worldPt.x - action.initialCenter.x
        );
        const deltaRad = currAngle - action.startAngleRad;
        if (Math.abs(deltaRad) > 0.002) {
          action.moved = true;
        }
        const totalDeg = Math.round(((action.frameRotation + deltaRad) * 180) / Math.PI);
        activeRotationDegRef.current = ((totalDeg % 360) + 360) % 360;

        const rotatedObjMap = new Map(
          action.initialObjects.map((o) => [
            o.id,
            rotateObject(o, action.initialCenter, deltaRad),
          ])
        );
        const rotatedStrokeMap = new Map(
          action.initialStrokes.map((s) => [
            s.id,
            rotateStroke(s, action.initialCenter, deltaRad),
          ])
        );
        onCommitPageMutation(
          (prev) => ({
            ...prev,
            objects: prev.objects.map((o) => rotatedObjMap.get(o.id) ?? o),
            strokes: prev.strokes.map((s) => rotatedStrokeMap.get(s.id) ?? s),
          }),
          false
        );
        return;
      }

      if (Math.hypot(dx, dy) > 1.5) {
        action.moved = true;
      }

      if (action.mode === 'move') {
        const movedObjMap = new Map(
          action.initialObjects.map((o) => [o.id, translateObject(o, dx, dy)])
        );
        const movedStrokeMap = new Map(
          action.initialStrokes.map((s) => [s.id, translateStroke(s, dx, dy)])
        );
        onCommitPageMutation(
          (prev) => ({
            ...prev,
            objects: prev.objects.map((o) => movedObjMap.get(o.id) ?? o),
            strokes: prev.strokes.map((s) => movedStrokeMap.get(s.id) ?? s),
          }),
          false // live drag update without pushing undo on every frame
        );
      } else if (action.mode === 'resize' && action.handle) {
        if (
          action.initialObjects.length === 1 &&
          action.initialStrokes.length === 0 &&
          action.initialObjects[0].kind === 'text'
        ) {
          const target = action.initialObjects[0];
          const localStart = action.frameRotation
            ? rotatePoint(action.startWorld, action.initialCenter, -action.frameRotation)
            : action.startWorld;
          const localCurr = action.frameRotation
            ? rotatePoint(worldPt, action.initialCenter, -action.frameRotation)
            : worldPt;
          const nextLocalBox = computeResizedBounds(
            action.initialBounds,
            action.handle,
            localCurr.x - localStart.x,
            localCurr.y - localStart.y
          );
          const localBaseText = {
            ...target,
            x: action.initialBounds.x,
            y: action.initialBounds.y,
            width: action.initialBounds.width,
            height: action.initialBounds.height,
          };
          const updatedLocal = computeResizedTextObject(
            localBaseText,
            action.handle,
            nextLocalBox
          );
          let finalTextObj = updatedLocal;
          if (action.frameRotation) {
            const localNewCenter = {
              x: updatedLocal.x + updatedLocal.width / 2,
              y: updatedLocal.y + updatedLocal.height / 2,
            };
            const worldNewCenter = rotatePoint(
              localNewCenter,
              action.initialCenter,
              action.frameRotation
            );
            finalTextObj = {
              ...updatedLocal,
              x: worldNewCenter.x - updatedLocal.width / 2,
              y: worldNewCenter.y - updatedLocal.height / 2,
            };
          }
          onCommitPageMutation(
            (prev) => ({
              ...prev,
              objects: prev.objects.map((o) =>
                o.id === finalTextObj.id ? finalTextObj : o
              ),
            }),
            false
          );
        } else if (
          action.frameRotation &&
          action.initialObjects.length === 1 &&
          action.initialStrokes.length === 0
        ) {
          const localStart = rotatePoint(
            action.startWorld,
            action.initialCenter,
            -action.frameRotation
          );
          const localCurr = rotatePoint(
            worldPt,
            action.initialCenter,
            -action.frameRotation
          );
          const nextLocalBox = computeResizedBounds(
            action.initialBounds,
            action.handle,
            localCurr.x - localStart.x,
            localCurr.y - localStart.y
          );
          const localNewCenter = {
            x: nextLocalBox.x + nextLocalBox.width / 2,
            y: nextLocalBox.y + nextLocalBox.height / 2,
          };
          const worldNewCenter = rotatePoint(
            localNewCenter,
            action.initialCenter,
            action.frameRotation
          );
          const target = action.initialObjects[0];
          const updatedObj: BoardObject = {
            ...target,
            x: worldNewCenter.x - nextLocalBox.width / 2,
            y: worldNewCenter.y - nextLocalBox.height / 2,
            width: nextLocalBox.width,
            height: nextLocalBox.height,
          };
          onCommitPageMutation(
            (prev) => ({
              ...prev,
              objects: prev.objects.map((o) =>
                o.id === updatedObj.id ? updatedObj : o
              ),
            }),
            false
          );
        } else {
          const nextBounds = computeResizedBounds(action.initialBounds, action.handle, dx, dy);
          const scaledObjMap = new Map(
            action.initialObjects.map((o) => [
              o.id,
              scaleObjectInBounds(o, action.initialBounds, nextBounds),
            ])
          );
          const scaledStrokeMap = new Map(
            action.initialStrokes.map((s) => [
              s.id,
              scaleStrokeInBounds(s, action.initialBounds, nextBounds),
            ])
          );
          onCommitPageMutation(
            (prev) => ({
              ...prev,
              objects: prev.objects.map((o) => scaledObjMap.get(o.id) ?? o),
              strokes: prev.strokes.map((s) => scaledStrokeMap.get(s.id) ?? s),
            }),
            false
          );
        }
      }
    }
  };

  const finishGesture = (pointerId: number) => {
    activePointersRef.current.delete(pointerId);

    if (isPinchingRef.current) {
      if (activePointersRef.current.size < 2) {
        isPinchingRef.current = false;
        prevPinchPairRef.current = null;
      }
      return;
    }

    if (isSpacePanningRef.current) {
      isSpacePanningRef.current = false;
      lastPanScreenRef.current = null;
      return;
    }

    if (activeStrokeRef.current) {
      const completed = activeStrokeRef.current;
      activeStrokeRef.current = null;
      if (completed.penType === 'laser') {
        laserStrokesRef.current.push({
          ...completed,
          expiresAt: Date.now() + 2000,
        });
        requestDraw();
      } else {
        onCommitPageMutation(
          (prev) => ({
            ...prev,
            strokes: [...prev.strokes, completed],
          }),
          true
        );
      }
      return;
    }

    if (eraserWorkingStrokesRef.current !== null) {
      const nextStrokes = eraserWorkingStrokesRef.current;
      const didChange = eraserChangedRef.current;
      eraserWorkingStrokesRef.current = null;
      eraserChangedRef.current = false;
      if (didChange) {
        onCommitPageMutation(
          (prev) => ({
            ...prev,
            strokes: nextStrokes,
          }),
          true
        );
      }
      return;
    }

    if (eraseRectRef.current) {
      const rect = eraseRectRef.current;
      eraseRectRef.current = null;
      dragStartWorldRef.current = null;
      if (rect.width > 4 || rect.height > 4) {
        const res = eraseInSelectedArea(
          pageRef.current.strokes,
          pageRef.current.objects,
          rect,
          createId
        );
        if (res.changed) {
          onCommitPageMutation(
            (prev) => ({
              ...prev,
              strokes: res.strokes,
              objects: res.objects,
            }),
            true
          );
        }
      }
      requestDraw();
      return;
    }

    if (previewLineRef.current) {
      const line = previewLineRef.current;
      previewLineRef.current = null;
      dragStartWorldRef.current = null;
      const dist = Math.hypot(line.x2 - line.x1, line.y2 - line.y1);
      if (dist >= 8) {
        onCommitPageMutation(
          (prev) => ({
            ...prev,
            objects: [...prev.objects, line],
          }),
          true
        );
      }
      requestDraw();
      return;
    }

    if (previewShapeRef.current) {
      const shape = previewShapeRef.current;
      previewShapeRef.current = null;
      dragStartWorldRef.current = null;
      const pts = shapePathPointsRef.current;
      shapePathPointsRef.current = [];

      if (shape.shapeType === 'arrow') {
        let totalLen = 0;
        for (let i = 1; i < pts.length; i++) {
          totalLen += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
        }
        if (pts.length >= 2 && totalLen >= 10) {
          const bounds = computeBoundsFromPoints(pts, 8);
          const finalShape: ShapeObject = {
            ...shape,
            x: bounds.x,
            y: bounds.y,
            width: bounds.width,
            height: bounds.height,
            pathPoints: pts,
          };
          onCommitPageMutation(
            (prev) => ({
              ...prev,
              objects: [...prev.objects, finalShape],
            }),
            true
          );
        }
      } else if (shape.width >= 8 || shape.height >= 8) {
        const finalShape: ShapeObject = {
          ...shape,
          width: Math.max(12, shape.width),
          height: Math.max(12, shape.height),
        };
        onCommitPageMutation(
          (prev) => ({
            ...prev,
            objects: [...prev.objects, finalShape],
          }),
          true
        );
      }
      requestDraw();
      return;
    }

    if (marqueeRectRef.current) {
      const rect = marqueeRectRef.current;
      marqueeRectRef.current = null;
      dragStartWorldRef.current = null;
      if (rect.width > 4 || rect.height > 4) {
        const objIds = pageRef.current.objects
          .filter((o) => rectsIntersect(getObjectBounds(o), rect))
          .map((o) => o.id);
        const strokeIds = pageRef.current.strokes
          .filter((s) => rectsIntersect(getStrokeBounds(s), rect))
          .map((s) => s.id);
        onSelectionChange({ objectIds: objIds, strokeIds });
      }
      requestDraw();
      return;
    }

    if (activeTool === 'lasso-select' && lassoPointsRef.current.length > 2) {
      const poly = lassoPointsRef.current;
      lassoPointsRef.current = [];
      const objIds = pageRef.current.objects
        .filter((o) => {
          const b = getObjectBounds(o);
          return pointInPolygon({ x: b.x + b.width / 2, y: b.y + b.height / 2 }, poly);
        })
        .map((o) => o.id);
      const strokeIds = pageRef.current.strokes
        .filter((s) => s.points.some((p) => pointInPolygon(p, poly)))
        .map((s) => s.id);
      onSelectionChange({ objectIds: objIds, strokeIds });
      requestDraw();
      return;
    }

    if (selectionActionRef.current) {
      const action = selectionActionRef.current;
      selectionActionRef.current = null;
      const hadAngleReadout = activeRotationDegRef.current !== null;
      activeRotationDegRef.current = null;
      if (action.moved) {
        // Record final position / size / rotation into undo history
        onCommitPageMutation((prev) => ({ ...prev }), true);
      } else if (hadAngleReadout) {
        requestDraw();
      }
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    const factor = e.deltaY < 0 ? 1.1 : 0.91;
    const anchor: Point = { x: e.clientX, y: e.clientY };
    onViewChange(zoomAtPoint(viewRef.current, viewRef.current.zoom * factor, anchor));
  };

  const handleDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const worldPt = screenToWorld({ x: e.clientX, y: e.clientY }, viewRef.current);
    for (let i = pageRef.current.objects.length - 1; i >= 0; i--) {
      const obj = pageRef.current.objects[i];
      if (obj.kind === 'text' && hitTestObject(obj, worldPt, 12)) {
        onEditTextObject(obj.id);
        return;
      }
    }
  };

  // Compute screen position for floating selection action toolbar (Rotate / Copy / Delete / Edit / Grid Density)
  const selectionFrame: SelectionFrame | null =
    selection.objectIds.length > 0 || selection.strokeIds.length > 0
      ? getSelectionFrame(page.objects, page.strokes, selection.objectIds, selection.strokeIds)
      : null;
  const selectionBounds = selectionFrame?.aabb ?? null;

  const selectedSingleText =
    selection.objectIds.length === 1 && selection.strokeIds.length === 0
      ? page.objects.find((o) => o.id === selection.objectIds[0] && o.kind === 'text')
      : undefined;

  const selectedSingleGrid =
    selection.objectIds.length === 1 && selection.strokeIds.length === 0
      ? (page.objects.find(
          (o) => o.id === selection.objectIds[0] && o.kind === 'graph' && o.graphType === 'grid'
        ) as GraphObject | undefined)
      : undefined;

  let cursorClass = 'cursor-crosshair';
  if (activeTool === 'select') cursorClass = 'cursor-move';
  else if (activeTool === 'eraser') cursorClass = 'cursor-cell';

  return (
    <div className="relative h-full w-full overflow-hidden">
      <canvas
        ref={canvasRef}
        data-testid="board-canvas"
        data-tool={activeTool}
        data-shape={activeShapeKind}
        data-pen={penSettings.penType}
        data-zoom={Math.round(view.zoom * 100)}
        data-strokes={page.strokes.length}
        data-objects={page.objects.length}
        className={`block h-full w-full touch-none ${cursorClass}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={(e) => finishGesture(e.pointerId)}
        onPointerCancel={(e) => finishGesture(e.pointerId)}
        onWheel={handleWheel}
        onDoubleClick={handleDoubleClick}
      />

      {/* Selection Action Toolbar (Rotate, Copy, Delete, Text Edit, Grid Density) */}
      {selectionBounds && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          style={{
            left: Math.max(
              16,
              Math.min(
                canvasSize.width - 280,
                (selectionBounds.x + selectionBounds.width / 2) * view.zoom + view.panX - 115
              )
            ),
            top: Math.max(
              72,
              selectionBounds.y * view.zoom + view.panY - 78
            ),
          }}
          className="glass-dock fixed z-25 flex items-center gap-1 rounded-full px-2 py-1.5"
        >
          {selectedSingleText && (
            <button
              type="button"
              onClick={() => onEditTextObject(selectedSingleText.id)}
              aria-label="Edit Selected Text"
              title="Edit Text"
              className="flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium text-slate-800 transition-all hover:bg-white/75 active:scale-95"
            >
              <Pencil className="h-3.5 w-3.5" />
              <span>Edit</span>
            </button>
          )}

          {selectedSingleGrid && (
            <div className="flex items-center gap-1 border-r border-slate-900/10 pr-2">
              <Grid3x3 className="h-3.5 w-3.5 text-slate-600" />
              {[16, 24, 32, 48].map((density) => (
                <button
                  key={density}
                  type="button"
                  onClick={() => onUpdateGridDensity(selectedSingleGrid.id, density)}
                  aria-label={`Grid density ${density}px`}
                  className={`font-mono-num rounded-full px-1.5 py-0.5 text-[10px] font-semibold transition-all ${
                    selectedSingleGrid.gridDensity === density
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'text-slate-700 hover:bg-white/75'
                  }`}
                >
                  {density}
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={() => onRotateSelected(Math.PI / 12)}
            aria-label="Rotate Selection"
            title="Rotate +15°"
            className="flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium text-slate-800 transition-all hover:bg-white/75 active:scale-95"
          >
            <RotateCw className="h-3.5 w-3.5" />
            <span>Rotate</span>
          </button>

          <button
            type="button"
            onClick={onDuplicateSelected}
            aria-label="Duplicate Selection"
            title="Duplicate"
            className="flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium text-slate-800 transition-all hover:bg-white/75 active:scale-95"
          >
            <Copy className="h-3.5 w-3.5" />
            <span>Copy</span>
          </button>

          <button
            type="button"
            onClick={onDeleteSelected}
            aria-label="Delete Selection"
            title="Delete"
            className="flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold text-red-600 transition-all hover:bg-red-50/85 active:scale-95"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Delete</span>
          </button>
        </div>
      )}
    </div>
  );
};
