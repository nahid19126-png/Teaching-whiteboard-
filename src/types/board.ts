export type PenType = 'pen' | 'highlighter' | 'marker' | 'magic' | 'star' | 'laser';

export type EraserMode = 'normal' | 'area';

export type ActiveTool =
  | 'pen'
  | 'eraser'
  | 'select'
  | 'rect-select'
  | 'lasso-select'
  | 'line-draw'
  | 'shape-draw';

export type ShapeKind =
  | 'triangle'
  | 'circle'
  | 'rectangle'
  | 'star'
  | 'smiley'
  | 'arrow';

export type LineKind = 'arrow' | 'simple' | 'dotted' | 'dashed' | 'wavy';

export type GraphKind = 'xy-axis' | 'bar' | 'line' | 'grid' | 'pie';

export type BackgroundKind = 'white' | 'black' | 'dot-grid' | 'line-page';

export interface Point {
  x: number;
  y: number;
  pressure?: number;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Stroke {
  id: string;
  penType: PenType;
  color: string;
  size: number;
  opacity: number;
  points: Point[];
  createdAt: number;
}

export interface LaserStroke extends Stroke {
  expiresAt: number;
}

export interface BaseBoardObject {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation?: number;
  locked?: boolean;
}

export interface ShapeObject extends BaseBoardObject {
  kind: 'shape';
  shapeType: ShapeKind;
  strokeColor: string;
  fillColor: string;
  strokeWidth: number;
  pathPoints?: Point[];
}

export interface LineObject extends BaseBoardObject {
  kind: 'line';
  lineType: LineKind;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  strokeColor: string;
  strokeWidth: number;
}

export interface TextObject extends BaseBoardObject {
  kind: 'text';
  text: string;
  fontSize: number;
  color: string;
}

export interface ImageObject extends BaseBoardObject {
  kind: 'image';
  src: string;
  alt?: string;
}

export interface EmojiObject extends BaseBoardObject {
  kind: 'emoji';
  emoji: string;
}

export interface GraphObject extends BaseBoardObject {
  kind: 'graph';
  graphType: GraphKind;
  gridDensity: number; // px spacing for grid graph template (e.g., 16, 24, 32, 48)
  title?: string;
  barValues?: number[];
  barLabels?: string[];
  barColors?: string[];
  lineValues?: number[];
  lineLabels?: string[];
  yMin?: number;
  yMax?: number;
  yStep?: number;
  pieValues?: number[];
  pieLabels?: string[];
  pieColors?: string[];
  xyXMin?: number;
  xyXMax?: number;
  xyXStep?: number;
  xyYMin?: number;
  xyYMax?: number;
  xyYStep?: number;
  darkTheme?: boolean;
}

export type BoardObject =
  | ShapeObject
  | LineObject
  | TextObject
  | ImageObject
  | EmojiObject
  | GraphObject;

export interface SlideBatchMeta {
  deckId: string;
  deckTitle: string;
  slideIndex: number; // 0-based index inside imported presentation
  totalSlides: number;
  sourceType: 'pdf' | 'pptx';
  isMaterialized: boolean;
  /** Lightweight text snippet shown on unloaded placeholders */
  previewText?: string;
}

export interface BoardPage {
  id: string;
  name: string;
  background: BackgroundKind;
  objects: BoardObject[];
  strokes: Stroke[];
  slideBatchMeta?: SlideBatchMeta;
}

export interface ViewportTransform {
  panX: number;
  panY: number;
  zoom: number;
}

export interface PenSettings {
  penType: PenType;
  color: string;
  size: number;
  opacity: number;
}

export interface EraserSettings {
  mode: EraserMode;
  size: number;
}

export interface SelectionState {
  objectIds: string[];
  strokeIds: string[];
}

/**
 * Clean extensible architecture hooks for future tools requested in the specification:
 * Lasso Select, Stickers (checkmark, cross, flower), Ruler / Grid guide, Lock Drawing, Color Picker.
 */
export interface FutureFeatureHooks {
  rulerGuideEnabled: boolean;
  drawingLocked: boolean;
  customColors: string[];
  stickerPalette: Array<{ id: string; label: string; symbol: string }>;
}

export const PEN_COLORS: ReadonlyArray<{ name: string; hex: string }> = [
  { name: 'Black', hex: '#111827' },
  { name: 'Blue', hex: '#2563EB' },
  { name: 'Red', hex: '#DC2626' },
  { name: 'Green', hex: '#16A34A' },
  { name: 'Yellow', hex: '#EAB308' },
  { name: 'Orange', hex: '#EA580C' },
  { name: 'Purple', hex: '#9333EA' },
  { name: 'Pink', hex: '#EC4899' },
];

export const APP_DOWNLOAD_CONFIG = {
  version: 'v1.0.0',
  playStoreUrl: 'https://play.google.com/store/apps',
  apkUrl: '#apk-download-ready',
  appName: 'Smart Drawing & Teaching Board',
};
