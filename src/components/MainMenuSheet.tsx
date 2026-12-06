import React from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  BoxSelect,
  Circle,
  Download,
  FileUp,
  Grid3x3,
  ImagePlus,
  Lasso,
  LineChart,
  Minus,
  MoreHorizontal,
  Move,
  Palette,
  PieChart,
  Save,
  Settings,
  Share2,
  Smile,
  Square,
  Star,
  Triangle,
  Type,
  Waves,
} from 'lucide-react';
import {
  APP_DOWNLOAD_CONFIG,
  type ActiveTool,
  type GraphKind,
  type LineKind,
  type ShapeKind,
} from '../types/board';
import { useAnimatedOpen } from '../utils/useAnimatedOpen';

interface MainMenuSheetProps {
  open: boolean;
  activeTool: ActiveTool;
  activeLineKind: LineKind;
  activeShapeKind: ShapeKind;
  onClose: () => void;
  onSaveBoard: () => void;
  onOpenExportModal: () => void;
  onShareBoard: () => void;
  onSelectTool: (tool: ActiveTool) => void;
  onSelectShapeDraw: (shape: ShapeKind) => void;
  onSelectLineDraw: (lineKind: LineKind) => void;
  onOpenBgModal: () => void;
  onTriggerImageUpload: () => void;
  onOpenTextModal: () => void;
  onOpenEmojiModal: () => void;
  onInsertGraph: (graph: GraphKind) => void;
  onOpenTemplateCharts: () => void;
  onOpenSettings: () => void;
  onOpenDownloadModal: () => void;
  pwaInstallable?: boolean;
}

interface MenuCircleButtonProps {
  label: string;
  active?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}

const MenuCircleButton: React.FC<MenuCircleButtonProps> = ({
  label,
  active = false,
  onClick,
  children,
}) => (
  <button
    type="button"
    onClick={onClick}
    aria-pressed={active}
    className="group flex w-[68px] shrink-0 flex-col items-center gap-1.5 text-center focus-visible:outline-none"
  >
    <span
      className={`flex h-11 w-11 items-center justify-center rounded-full transition-all duration-150 group-hover:-translate-y-0.5 group-hover:scale-[1.04] group-active:scale-[0.94] ${
        active
          ? 'liquid-lens text-blue-700'
          : 'glass-orb text-slate-900'
      }`}
    >
      <span className="relative z-10 flex items-center justify-center">
        {children}
      </span>
    </span>
    <span
      className={`text-[11px] leading-tight whitespace-nowrap ${
        active ? 'font-semibold text-blue-700' : 'font-medium text-slate-700'
      }`}
    >
      {label}
    </span>
  </button>
);

export const MainMenuSheet: React.FC<MainMenuSheetProps> = ({
  open,
  activeTool,
  activeLineKind,
  activeShapeKind,
  onClose,
  onSaveBoard,
  onOpenExportModal,
  onShareBoard,
  onSelectTool,
  onSelectShapeDraw,
  onSelectLineDraw,
  onOpenBgModal,
  onTriggerImageUpload,
  onOpenTextModal,
  onOpenEmojiModal,
  onInsertGraph,
  onOpenTemplateCharts,
  onOpenSettings,
  onOpenDownloadModal,
  pwaInstallable = false,
}) => {
  const { shouldRender, isVisible } = useAnimatedOpen(open, 220);
  if (!shouldRender) return null;

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col justify-end bg-slate-900/45 backdrop-blur-[1px] transition-opacity duration-200 ${
        isVisible ? 'opacity-100 ease-out' : 'pointer-events-none opacity-0 ease-in'
      }`}
      aria-hidden={!isVisible}
      onClick={onClose}
      role="presentation"
    >
      {/* Hint text above the bottom sheet matching reference Image 2 */}
      <div
        className={`pointer-events-none mb-2.5 text-center transition-all duration-200 ${
          isVisible ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-0'
        }`}
      >
        <span className="text-sm font-semibold tracking-tight text-white drop-shadow-sm">
          touch anywhere to close the menu
        </span>
      </div>

      {/* Bottom Window Sheet */}
      <section
        role="dialog"
        aria-label="Main Menu"
        onClick={(e) => e.stopPropagation()}
        onPointerDown={(e) => e.stopPropagation()}
        className={`glass-panel max-h-[88vh] w-full overflow-y-auto rounded-t-3xl px-5 pt-2 pb-4 transition-all duration-200 sm:px-7 ${
          isVisible
            ? 'translate-y-0 opacity-100 ease-out'
            : 'translate-y-8 opacity-0 ease-in'
        }`}
      >
        {/* Drag Handle */}
        <div className="mx-auto mb-1.5 h-1.5 w-11 rounded-full bg-slate-900/20" />
        <h2 className="mb-1.5 text-center text-sm font-bold tracking-wide text-slate-900 uppercase">
          Main Menu
        </h2>

        <div className="divide-y divide-slate-900/10 [&>div]:py-1.5">
          {/* 1) SAVE / EXPORT / SHARE */}
          <div>
            <h3 className="mb-1.5 text-xs font-bold tracking-wide text-slate-700 uppercase">
              Save / Export / Share
            </h3>
            <div className="flex flex-wrap items-start justify-start gap-3">
              <MenuCircleButton label="Save" onClick={onSaveBoard}>
                <Save className="h-5 w-5" strokeWidth={1.8} />
              </MenuCircleButton>
              <MenuCircleButton label="Export" onClick={onOpenExportModal}>
                <FileUp className="h-5 w-5" strokeWidth={1.8} />
              </MenuCircleButton>
              <MenuCircleButton label="Share" onClick={onShareBoard}>
                <Share2 className="h-5 w-5" strokeWidth={1.8} />
              </MenuCircleButton>
            </div>
          </div>

          {/* 2) SELECT & MOVE (Core Feature) */}
          <div className="py-2">
            <h3 className="mb-2.5 text-xs font-bold tracking-wide text-slate-700 uppercase">
              Select &amp; Move (Core Feature)
            </h3>
            <div className="flex flex-wrap items-start justify-start gap-3">
              <MenuCircleButton
                label="Select & Move"
                active={activeTool === 'select'}
                onClick={() => {
                  onSelectTool('select');
                  onClose();
                }}
              >
                <Move className="h-5 w-5" strokeWidth={1.8} />
              </MenuCircleButton>
              <MenuCircleButton
                label="Rect Select"
                active={activeTool === 'rect-select'}
                onClick={() => {
                  onSelectTool('rect-select');
                  onClose();
                }}
              >
                <BoxSelect className="h-5 w-5" strokeWidth={1.8} />
              </MenuCircleButton>
              <MenuCircleButton
                label="Lasso Select"
                active={activeTool === 'lasso-select'}
                onClick={() => {
                  onSelectTool('lasso-select');
                  onClose();
                }}
              >
                <Lasso className="h-5 w-5" strokeWidth={1.8} />
              </MenuCircleButton>
            </div>
          </div>

          {/* 3) SHAPES */}
          <div className="py-2">
            <h3 className="mb-2.5 text-xs font-bold tracking-wide text-slate-700 uppercase">
              Shapes
            </h3>
            <div className="flex flex-wrap items-start justify-start gap-3">
              <MenuCircleButton
                label="Triangle"
                active={activeTool === 'shape-draw' && activeShapeKind === 'triangle'}
                onClick={() => {
                  onSelectShapeDraw('triangle');
                  onClose();
                }}
              >
                <Triangle className="h-5 w-5" strokeWidth={1.8} />
              </MenuCircleButton>
              <MenuCircleButton
                label="Circle"
                active={activeTool === 'shape-draw' && activeShapeKind === 'circle'}
                onClick={() => {
                  onSelectShapeDraw('circle');
                  onClose();
                }}
              >
                <Circle className="h-5 w-5" strokeWidth={1.8} />
              </MenuCircleButton>
              <MenuCircleButton
                label="Rectangle"
                active={activeTool === 'shape-draw' && activeShapeKind === 'rectangle'}
                onClick={() => {
                  onSelectShapeDraw('rectangle');
                  onClose();
                }}
              >
                <Square className="h-5 w-5" strokeWidth={1.8} />
              </MenuCircleButton>
              <MenuCircleButton
                label="Star"
                active={activeTool === 'shape-draw' && activeShapeKind === 'star'}
                onClick={() => {
                  onSelectShapeDraw('star');
                  onClose();
                }}
              >
                <Star className="h-5 w-5" strokeWidth={1.8} />
              </MenuCircleButton>
              <MenuCircleButton
                label="Smiling Face"
                active={activeTool === 'shape-draw' && activeShapeKind === 'smiley'}
                onClick={() => {
                  onSelectShapeDraw('smiley');
                  onClose();
                }}
              >
                <Smile className="h-5 w-5" strokeWidth={1.8} />
              </MenuCircleButton>
              <MenuCircleButton
                label="Arrow Shape"
                active={activeTool === 'shape-draw' && activeShapeKind === 'arrow'}
                onClick={() => {
                  onSelectShapeDraw('arrow');
                  onClose();
                }}
              >
                <ArrowRight className="h-5 w-5" strokeWidth={1.8} />
              </MenuCircleButton>
            </div>
          </div>

          {/* 4) LINES */}
          <div className="py-2">
            <h3 className="mb-2.5 text-xs font-bold tracking-wide text-slate-700 uppercase">
              Lines
            </h3>
            <div className="flex flex-wrap items-start justify-start gap-3">
              <MenuCircleButton
                label="Arrow Line"
                active={activeTool === 'line-draw' && activeLineKind === 'arrow'}
                onClick={() => {
                  onSelectLineDraw('arrow');
                  onClose();
                }}
              >
                <ArrowUpRight className="h-5 w-5" strokeWidth={1.8} />
              </MenuCircleButton>
              <MenuCircleButton
                label="Simple Line"
                active={activeTool === 'line-draw' && activeLineKind === 'simple'}
                onClick={() => {
                  onSelectLineDraw('simple');
                  onClose();
                }}
              >
                <Minus className="h-5 w-5" strokeWidth={1.8} />
              </MenuCircleButton>
              <MenuCircleButton
                label="Dotted Line"
                active={activeTool === 'line-draw' && activeLineKind === 'dotted'}
                onClick={() => {
                  onSelectLineDraw('dotted');
                  onClose();
                }}
              >
                <MoreHorizontal className="h-5 w-5" strokeWidth={2} />
              </MenuCircleButton>
              <MenuCircleButton
                label="Dashed Line"
                active={activeTool === 'line-draw' && activeLineKind === 'dashed'}
                onClick={() => {
                  onSelectLineDraw('dashed');
                  onClose();
                }}
              >
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeDasharray="4 3"
                  aria-hidden="true"
                >
                  <line x1="3" y1="12" x2="21" y2="12" />
                </svg>
              </MenuCircleButton>
              <MenuCircleButton
                label="Wavy Line"
                active={activeTool === 'line-draw' && activeLineKind === 'wavy'}
                onClick={() => {
                  onSelectLineDraw('wavy');
                  onClose();
                }}
              >
                <Waves className="h-5 w-5" strokeWidth={1.8} />
              </MenuCircleButton>
            </div>
          </div>

          {/* 5) INSERT */}
          <div className="py-2">
            <h3 className="mb-2.5 text-xs font-bold tracking-wide text-slate-700 uppercase">
              Insert
            </h3>
            <div className="flex flex-wrap items-start justify-start gap-3">
              <MenuCircleButton label="Bg Color" onClick={onOpenBgModal}>
                <Palette className="h-5 w-5" strokeWidth={1.8} />
              </MenuCircleButton>
              <MenuCircleButton label="Import Image" onClick={onTriggerImageUpload}>
                <ImagePlus className="h-5 w-5" strokeWidth={1.8} />
              </MenuCircleButton>
              <MenuCircleButton label="Insert Text" onClick={onOpenTextModal}>
                <Type className="h-5 w-5" strokeWidth={1.8} />
              </MenuCircleButton>
              <MenuCircleButton label="Emoji" onClick={onOpenEmojiModal}>
                <Smile className="h-5 w-5" strokeWidth={1.8} />
              </MenuCircleButton>
            </div>
          </div>

          {/* 6) GRAPH TEMPLATES */}
          <div className="py-2">
            <h3 className="mb-2.5 text-xs font-bold tracking-wide text-slate-700 uppercase">
              Graph Templates
            </h3>
            <div className="flex flex-wrap items-start justify-start gap-3">
              <MenuCircleButton
                label="X-Y Axis"
                onClick={() => {
                  onInsertGraph('xy-axis');
                  onClose();
                }}
              >
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M12 3v18" />
                  <path d="M3 12h18" />
                  <path d="M9 6l3-3 3 3" />
                  <path d="M18 9l3 3-3 3" />
                </svg>
              </MenuCircleButton>
              <MenuCircleButton
                label="Bar Graph"
                onClick={() => {
                  onInsertGraph('bar');
                  onClose();
                }}
              >
                <BarChart3 className="h-5 w-5" strokeWidth={1.8} />
              </MenuCircleButton>
              <MenuCircleButton
                label="Line Graph"
                onClick={() => {
                  onInsertGraph('line');
                  onClose();
                }}
              >
                <LineChart className="h-5 w-5" strokeWidth={1.8} />
              </MenuCircleButton>
              <MenuCircleButton
                label="Grid Graph"
                onClick={() => {
                  onInsertGraph('grid');
                  onClose();
                }}
              >
                <Grid3x3 className="h-5 w-5" strokeWidth={1.8} />
              </MenuCircleButton>
              <MenuCircleButton
                label="Pie Chart"
                onClick={() => {
                  onInsertGraph('pie');
                  onClose();
                }}
              >
                <PieChart className="h-5 w-5" strokeWidth={1.8} />
              </MenuCircleButton>
              <MenuCircleButton
                label="Template Chart"
                onClick={() => {
                  onClose();
                  onOpenTemplateCharts();
                }}
              >
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M3 3v18h18" />
                  <path d="M7 16v-4" />
                  <path d="M12 16V9" />
                  <path d="M17 16v-2" />
                  <path d="M17 4v5" />
                  <path d="M14.5 6.5h5" />
                </svg>
              </MenuCircleButton>
            </div>
          </div>

          {/* 7) SETTINGS & DOWNLOAD APP */}
          <div className="pt-2.5 pb-1">
            <h3 className="mb-2 text-xs font-bold tracking-wide text-slate-700 uppercase">
              Settings &amp; App / Version
            </h3>
            <div className="flex flex-wrap items-center justify-start gap-3">
              <MenuCircleButton
                label="Settings"
                onClick={() => {
                  onClose();
                  onOpenSettings();
                }}
              >
                <Settings className="h-5 w-5" strokeWidth={1.8} />
              </MenuCircleButton>
              <MenuCircleButton label="Download App" onClick={onOpenDownloadModal}>
                <span className="relative flex items-center justify-center">
                  <Download className="h-5 w-5" strokeWidth={1.8} />
                  {pwaInstallable && (
                    <span
                      aria-hidden="true"
                      className="absolute -top-1 -right-1.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-emerald-500"
                    />
                  )}
                </span>
              </MenuCircleButton>
              <span className="font-mono-num text-xs font-medium text-slate-500">
                {APP_DOWNLOAD_CONFIG.version}
              </span>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
