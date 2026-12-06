export type HudItemId =
  | 'pages'
  | 'undoRedo'
  | 'zoom'
  | 'mainMenu'
  | 'penEraser'
  | 'hideUi';

export type HudPresetId =
  | 'default'
  | 'phone'
  | 'tablet'
  | 'laptop'
  | 'desktop'
  | 'left-handed';

export interface HudItemLayout {
  /** Normalized horizontal center in [0, 1] relative to viewport width */
  xPct: number;
  /** Normalized vertical center in [0, 1] relative to viewport height */
  yPct: number;
  /** Scale multiplier in [0.75, 1.5] */
  scale: number;
}

export interface HudLayoutState {
  version: 1;
  presetId: HudPresetId | 'custom';
  basePresetId?: HudPresetId;
  items: Record<HudItemId, HudItemLayout>;
}

export interface HudItemMeta {
  id: HudItemId;
  label: string;
  shortLabel: string;
  baseWidth: number;
  baseHeight: number;
}

export interface HudPresetDefinition {
  id: HudPresetId;
  name: string;
  subtitle: string;
  scaleHint: string;
  items: Record<HudItemId, HudItemLayout>;
}

export const HUD_ITEM_ORDER: ReadonlyArray<HudItemId> = [
  'pages',
  'undoRedo',
  'zoom',
  'mainMenu',
  'penEraser',
  'hideUi',
];

export const HUD_ITEM_META: Record<HudItemId, HudItemMeta> = {
  pages: {
    id: 'pages',
    label: 'Pages & Layers',
    shortLabel: 'Pages',
    baseWidth: 48,
    baseHeight: 48,
  },
  undoRedo: {
    id: 'undoRedo',
    label: 'Undo / Redo',
    shortLabel: 'Undo/Redo',
    baseWidth: 108,
    baseHeight: 56,
  },
  zoom: {
    id: 'zoom',
    label: 'Zoom Controls',
    shortLabel: 'Zoom',
    baseWidth: 48,
    baseHeight: 48,
  },
  mainMenu: {
    id: 'mainMenu',
    label: 'Main Menu',
    shortLabel: 'Menu',
    baseWidth: 48,
    baseHeight: 48,
  },
  penEraser: {
    id: 'penEraser',
    label: 'Pen & Eraser',
    shortLabel: 'Pen/Eraser',
    baseWidth: 124,
    baseHeight: 64,
  },
  hideUi: {
    id: 'hideUi',
    label: 'Hide / Show UI',
    shortLabel: 'Hide UI',
    baseWidth: 48,
    baseHeight: 48,
  },
};

export const HUD_PRESETS: ReadonlyArray<HudPresetDefinition> = [
  {
    id: 'default',
    name: 'Default',
    subtitle: 'Standard layout',
    scaleHint: '100%',
    items: {
      pages: { xPct: 0.03, yPct: 0.05, scale: 1.0 },
      undoRedo: { xPct: 0.5, yPct: 0.05, scale: 1.0 },
      zoom: { xPct: 0.97, yPct: 0.05, scale: 1.0 },
      mainMenu: { xPct: 0.03, yPct: 0.94, scale: 1.0 },
      penEraser: { xPct: 0.5, yPct: 0.94, scale: 1.0 },
      hideUi: { xPct: 0.97, yPct: 0.94, scale: 1.0 },
    },
  },
  {
    id: 'phone',
    name: 'Phone',
    subtitle: 'Compact thumb reach',
    scaleHint: '85%',
    items: {
      pages: { xPct: 0.06, yPct: 0.05, scale: 0.85 },
      undoRedo: { xPct: 0.5, yPct: 0.05, scale: 0.85 },
      hideUi: { xPct: 0.94, yPct: 0.05, scale: 0.85 },
      mainMenu: { xPct: 0.1, yPct: 0.93, scale: 0.88 },
      penEraser: { xPct: 0.5, yPct: 0.93, scale: 0.88 },
      zoom: { xPct: 0.9, yPct: 0.93, scale: 0.88 },
    },
  },
  {
    id: 'tablet',
    name: 'Tablet',
    subtitle: 'Ergonomic stylus',
    scaleHint: '112%',
    items: {
      pages: { xPct: 0.035, yPct: 0.055, scale: 1.12 },
      undoRedo: { xPct: 0.5, yPct: 0.055, scale: 1.1 },
      zoom: { xPct: 0.965, yPct: 0.055, scale: 1.12 },
      mainMenu: { xPct: 0.035, yPct: 0.935, scale: 1.14 },
      penEraser: { xPct: 0.5, yPct: 0.935, scale: 1.14 },
      hideUi: { xPct: 0.965, yPct: 0.935, scale: 1.12 },
    },
  },
  {
    id: 'laptop',
    name: 'Laptop',
    subtitle: 'Trackpad split',
    scaleHint: '102%',
    items: {
      pages: { xPct: 0.035, yPct: 0.055, scale: 1.0 },
      undoRedo: { xPct: 0.17, yPct: 0.055, scale: 1.0 },
      zoom: { xPct: 0.965, yPct: 0.055, scale: 1.0 },
      mainMenu: { xPct: 0.04, yPct: 0.935, scale: 1.04 },
      penEraser: { xPct: 0.5, yPct: 0.935, scale: 1.05 },
      hideUi: { xPct: 0.965, yPct: 0.935, scale: 1.0 },
    },
  },
  {
    id: 'desktop',
    name: 'PC / Monitor',
    subtitle: 'High-visibility large',
    scaleHint: '130%',
    items: {
      pages: { xPct: 0.04, yPct: 0.065, scale: 1.3 },
      undoRedo: { xPct: 0.5, yPct: 0.065, scale: 1.28 },
      zoom: { xPct: 0.96, yPct: 0.065, scale: 1.3 },
      mainMenu: { xPct: 0.04, yPct: 0.925, scale: 1.32 },
      penEraser: { xPct: 0.5, yPct: 0.925, scale: 1.32 },
      hideUi: { xPct: 0.96, yPct: 0.925, scale: 1.3 },
    },
  },
  {
    id: 'left-handed',
    name: 'Left-Handed',
    subtitle: 'Left-side reach',
    scaleHint: '105%',
    items: {
      undoRedo: { xPct: 0.11, yPct: 0.055, scale: 1.05 },
      zoom: { xPct: 0.035, yPct: 0.17, scale: 1.05 },
      pages: { xPct: 0.965, yPct: 0.055, scale: 1.02 },
      mainMenu: { xPct: 0.035, yPct: 0.78, scale: 1.06 },
      penEraser: { xPct: 0.11, yPct: 0.93, scale: 1.08 },
      hideUi: { xPct: 0.965, yPct: 0.935, scale: 1.0 },
    },
  },
];

export const HUD_STORAGE_KEY = 'smart_teaching_board_hud_layout_v1';
export const HUD_MIN_SCALE = 0.75;
export const HUD_MAX_SCALE = 1.5;

export function clampHudScale(scale: number): number {
  if (!Number.isFinite(scale)) return 1;
  const clamped = Math.max(HUD_MIN_SCALE, Math.min(HUD_MAX_SCALE, scale));
  return Math.round(clamped * 100) / 100;
}

export function clonePresetItems(
  items: Record<HudItemId, HudItemLayout>
): Record<HudItemId, HudItemLayout> {
  return {
    pages: { ...items.pages },
    undoRedo: { ...items.undoRedo },
    zoom: { ...items.zoom },
    mainMenu: { ...items.mainMenu },
    penEraser: { ...items.penEraser },
    hideUi: { ...items.hideUi },
  };
}

export function getHudPresetById(presetId: HudPresetId): HudPresetDefinition {
  return HUD_PRESETS.find((p) => p.id === presetId) ?? HUD_PRESETS[0];
}

export function createHudLayoutFromPreset(presetId: HudPresetId): HudLayoutState {
  const preset = getHudPresetById(presetId);
  return {
    version: 1,
    presetId,
    basePresetId: presetId,
    items: clonePresetItems(preset.items),
  };
}

export function getDefaultHudLayout(): HudLayoutState {
  return createHudLayoutFromPreset('default');
}

export interface ResolvedHudScreenRect {
  centerX: number;
  centerY: number;
  /** Unscaled top-left X where CSS `transform: scale(scale)` with `transform-origin: center` places it accurately */
  baseLeft: number;
  /** Unscaled top-left Y where CSS `transform: scale(scale)` with `transform-origin: center` places it accurately */
  baseTop: number;
  /** Visual bounding box left after scaling */
  visualLeft: number;
  /** Visual bounding box top after scaling */
  visualTop: number;
  visualWidth: number;
  visualHeight: number;
  scale: number;
}

/**
 * Resolves a HUD control's viewport pixel coordinates, clamped cleanly inside safe screen margins
 * regardless of scale or viewport dimensions.
 */
export function resolveHudItemScreenRect(
  itemId: HudItemId,
  layout: HudItemLayout,
  viewportWidth: number,
  viewportHeight: number,
  edgeMargin = 12
): ResolvedHudScreenRect {
  const meta = HUD_ITEM_META[itemId];
  const scale = clampHudScale(layout.scale);
  const visualWidth = meta.baseWidth * scale;
  const visualHeight = meta.baseHeight * scale;
  const halfW = visualWidth / 2;
  const halfH = visualHeight / 2;

  const minX = Math.min(viewportWidth / 2, edgeMargin + halfW);
  const maxX = Math.max(viewportWidth / 2, viewportWidth - edgeMargin - halfW);
  const minY = Math.min(viewportHeight / 2, edgeMargin + halfH);
  const maxY = Math.max(viewportHeight / 2, viewportHeight - edgeMargin - halfH);

  const rawCenterX = (Number.isFinite(layout.xPct) ? layout.xPct : 0.5) * viewportWidth;
  const rawCenterY = (Number.isFinite(layout.yPct) ? layout.yPct : 0.5) * viewportHeight;

  const centerX = Math.max(minX, Math.min(maxX, rawCenterX));
  const centerY = Math.max(minY, Math.min(maxY, rawCenterY));

  return {
    centerX,
    centerY,
    baseLeft: centerX - meta.baseWidth / 2,
    baseTop: centerY - meta.baseHeight / 2,
    visualLeft: centerX - halfW,
    visualTop: centerY - halfH,
    visualWidth,
    visualHeight,
    scale,
  };
}

/**
 * Computes updated normalized HUD coordinates after dragging by (dx, dy) pixels from an initial layout.
 */
export function moveHudItemByDelta(
  itemId: HudItemId,
  startLayout: HudItemLayout,
  dx: number,
  dy: number,
  viewportWidth: number,
  viewportHeight: number,
  edgeMargin = 12
): HudItemLayout {
  const safeW = Math.max(1, viewportWidth);
  const safeH = Math.max(1, viewportHeight);
  const startRect = resolveHudItemScreenRect(itemId, startLayout, safeW, safeH, edgeMargin);
  const nextCenterX = startRect.centerX + dx;
  const nextCenterY = startRect.centerY + dy;

  const clampedRect = resolveHudItemScreenRect(
    itemId,
    {
      xPct: nextCenterX / safeW,
      yPct: nextCenterY / safeH,
      scale: startLayout.scale,
    },
    safeW,
    safeH,
    edgeMargin
  );

  return {
    xPct: Math.round((clampedRect.centerX / safeW) * 10000) / 10000,
    yPct: Math.round((clampedRect.centerY / safeH) * 10000) / 10000,
    scale: clampHudScale(startLayout.scale),
  };
}

export function scaleAllHudItems(
  layout: HudLayoutState,
  nextScale: number
): HudLayoutState {
  const s = clampHudScale(nextScale);
  const items = clonePresetItems(layout.items);
  for (const id of HUD_ITEM_ORDER) {
    items[id] = { ...items[id], scale: s };
  }
  return {
    ...layout,
    presetId: 'custom',
    items,
  };
}

export interface AnchoredPopoverPosition {
  left: number;
  top: number;
  placement: 'above' | 'below';
  pointerOffsetX: number;
}

/**
 * Anchors a floating popover (PenPanel, EraserPanel, ZoomPopover) cleanly above or below its
 * customized trigger HUD rect while guaranteeing the popover stays inside the viewport.
 */
export function resolveAnchoredPopoverPosition(
  anchorRect: ResolvedHudScreenRect,
  popoverWidth: number,
  popoverHeight: number,
  viewportWidth: number,
  viewportHeight: number,
  gap = 12,
  screenPadding = 12
): AnchoredPopoverPosition {
  const effectiveWidth = Math.min(popoverWidth, Math.max(180, viewportWidth - screenPadding * 2));
  const rawLeft = anchorRect.centerX - effectiveWidth / 2;
  const maxLeft = Math.max(screenPadding, viewportWidth - screenPadding - effectiveWidth);
  const left = Math.max(screenPadding, Math.min(maxLeft, rawLeft));

  const spaceAbove = anchorRect.visualTop - screenPadding;
  const spaceBelow = viewportHeight - (anchorRect.visualTop + anchorRect.visualHeight) - screenPadding;

  let placement: 'above' | 'below';
  if (anchorRect.centerY > viewportHeight * 0.5) {
    placement = spaceAbove >= Math.min(popoverHeight, 180) || spaceAbove >= spaceBelow ? 'above' : 'below';
  } else {
    placement = spaceBelow >= Math.min(popoverHeight, 180) || spaceBelow >= spaceAbove ? 'below' : 'above';
  }

  let top =
    placement === 'above'
      ? anchorRect.visualTop - gap - popoverHeight
      : anchorRect.visualTop + anchorRect.visualHeight + gap;

  const maxTop = Math.max(screenPadding, viewportHeight - screenPadding - popoverHeight);
  top = Math.max(screenPadding, Math.min(maxTop, top));

  const pointerOffsetX = Math.max(
    24,
    Math.min(effectiveWidth - 24, anchorRect.centerX - left)
  );

  return {
    left,
    top,
    placement,
    pointerOffsetX,
  };
}

export function sanitizeHudLayout(raw: unknown): HudLayoutState {
  const fallback = getDefaultHudLayout();
  if (!raw || typeof raw !== 'object') return fallback;
  const obj = raw as Partial<HudLayoutState>;
  const rawItems = obj.items;
  if (!rawItems || typeof rawItems !== 'object') return fallback;

  const items = clonePresetItems(fallback.items);
  for (const id of HUD_ITEM_ORDER) {
    const entry = (rawItems as Record<string, Partial<HudItemLayout> | undefined>)[id];
    if (entry && typeof entry === 'object') {
      items[id] = {
        xPct:
          typeof entry.xPct === 'number' && Number.isFinite(entry.xPct)
            ? Math.max(0, Math.min(1, entry.xPct))
            : fallback.items[id].xPct,
        yPct:
          typeof entry.yPct === 'number' && Number.isFinite(entry.yPct)
            ? Math.max(0, Math.min(1, entry.yPct))
            : fallback.items[id].yPct,
        scale:
          typeof entry.scale === 'number' && Number.isFinite(entry.scale)
            ? clampHudScale(entry.scale)
            : fallback.items[id].scale,
      };
    }
  }

  const validPreset: HudPresetId | 'custom' =
    obj.presetId === 'custom'
      ? 'custom'
      : HUD_PRESETS.find((p) => p.id === obj.presetId)?.id ?? 'custom';

  const validBase: HudPresetId | undefined = HUD_PRESETS.find(
    (p) => p.id === obj.basePresetId
  )?.id;

  return {
    version: 1,
    presetId: validPreset,
    basePresetId: validBase,
    items,
  };
}

export function loadHudLayout(): HudLayoutState {
  try {
    const raw = window.localStorage.getItem(HUD_STORAGE_KEY);
    if (!raw) return getDefaultHudLayout();
    return sanitizeHudLayout(JSON.parse(raw));
  } catch {
    return getDefaultHudLayout();
  }
}

export function saveHudLayout(layout: HudLayoutState): boolean {
  try {
    window.localStorage.setItem(HUD_STORAGE_KEY, JSON.stringify(layout));
    return true;
  } catch {
    return false;
  }
}
