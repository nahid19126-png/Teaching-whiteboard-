import React from 'react';
import { ArrowUp, Eraser, Eye, EyeOff } from 'lucide-react';
import type { ActiveTool, PenType } from '../types/board';
import type { HudItemId, HudItemLayout, HudLayoutState } from '../utils/hudPresets';
import { HudPositionWrapper } from './HudPositionWrapper';

interface BottomBarProps {
  uiHidden: boolean;
  activeTool: ActiveTool;
  penColor: string;
  penType: PenType;
  mainMenuOpen: boolean;
  penPanelOpen: boolean;
  eraserPanelOpen: boolean;
  hudLayout: HudLayoutState;
  viewport: { width: number; height: number };
  hudEditing: boolean;
  selectedHudItem: HudItemId;
  onSelectHudItem: (id: HudItemId) => void;
  onMoveHudItem: (id: HudItemId, next: HudItemLayout) => void;
  onToggleMainMenu: () => void;
  onPenClick: () => void;
  onEraserClick: () => void;
  onToggleHideUi: () => void;
}

export const BottomBar: React.FC<BottomBarProps> = ({
  uiHidden,
  activeTool,
  penColor,
  penType,
  mainMenuOpen,
  penPanelOpen,
  eraserPanelOpen,
  hudLayout,
  viewport,
  hudEditing,
  selectedHudItem,
  onSelectHudItem,
  onMoveHudItem,
  onToggleMainMenu,
  onPenClick,
  onEraserClick,
  onToggleHideUi,
}) => {
  const isPenActive = activeTool === 'pen' || penPanelOpen;
  const isEraserActive = !penPanelOpen && (activeTool === 'eraser' || eraserPanelOpen);
  const showLens = isPenActive || isEraserActive;
  const lensOffsetX = isEraserActive ? 60 : 0; // 52px button + 8px gap

  return (
    <nav aria-label="Board tools">
      {/* Main Menu Up-Arrow Button (↑) */}
      <HudPositionWrapper
        itemId="mainMenu"
        layout={hudLayout.items.mainMenu}
        viewportWidth={viewport.width}
        viewportHeight={viewport.height}
        hidden={uiHidden}
        hudEditing={hudEditing}
        selected={selectedHudItem === 'mainMenu'}
        onSelectHudItem={onSelectHudItem}
        onMoveHudItem={onMoveHudItem}
      >
        <button
          type="button"
          onClick={onToggleMainMenu}
          aria-label="Open Main Menu"
          aria-expanded={mainMenuOpen}
          title="Main Menu"
          className={`glass-orb flex h-12 w-12 items-center justify-center rounded-full text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
            mainMenuOpen ? 'glass-orb-active text-blue-700' : ''
          }`}
        >
          <ArrowUp className="relative z-10 h-5 w-5" strokeWidth={2.2} />
        </button>
      </HudPositionWrapper>

      {/* Pen + Eraser Liquid Glass Pill Dock with Gliding Liquid Lens Indicator */}
      <HudPositionWrapper
        itemId="penEraser"
        layout={hudLayout.items.penEraser}
        viewportWidth={viewport.width}
        viewportHeight={viewport.height}
        hidden={uiHidden}
        hudEditing={hudEditing}
        selected={selectedHudItem === 'penEraser'}
        onSelectHudItem={onSelectHudItem}
        onMoveHudItem={onMoveHudItem}
      >
        <div
          data-testid="bottom-tool-dock"
          data-active-lens={isEraserActive ? 'eraser' : isPenActive ? 'pen' : 'none'}
          className="glass-dock relative flex items-center gap-2 rounded-full p-1.5"
        >
          {/* Sliding Liquid Glass Lens Bubble */}
          <div
            aria-hidden="true"
            data-testid="liquid-lens-indicator"
            className="liquid-lens pointer-events-none absolute top-1.5 left-1.5 h-13 w-13 rounded-full transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{
              transform: `translateX(${lensOffsetX}px) scale(${showLens ? 1 : 0.82})`,
              opacity: showLens ? 1 : 0,
            }}
          />

          {/* Pen Button */}
          <button
            type="button"
            onClick={onPenClick}
            aria-label={`Pen tool (${penType})`}
            aria-expanded={penPanelOpen}
            aria-pressed={isPenActive}
            title="Pen & Brushes"
            className={`relative z-10 flex h-13 w-13 items-center justify-center rounded-full transition-transform duration-150 hover:scale-[1.04] active:scale-[0.94] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
              isPenActive ? 'text-slate-950' : 'text-slate-700 hover:text-slate-900'
            }`}
          >
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M15.5 4.5L19.5 8.5L9.5 18.5L4.5 19.5L5.5 14.5L15.5 4.5Z"
                fill={penColor === '#111827' ? '#ef4444' : penColor}
                fillOpacity="0.9"
                stroke="#0f172a"
                strokeWidth="1.75"
                strokeLinejoin="round"
              />
              <path d="M13 7L17 11" stroke="#0f172a" strokeWidth="1.75" />
            </svg>
            <span
              className="absolute right-1 bottom-1 h-3 w-3 rounded-full border-2 border-white shadow-sm"
              style={{ backgroundColor: penColor }}
              aria-hidden="true"
            />
          </button>

          {/* Eraser Button */}
          <button
            type="button"
            onClick={onEraserClick}
            aria-label="Eraser tool"
            aria-expanded={eraserPanelOpen}
            aria-pressed={isEraserActive}
            title="Eraser"
            className={`relative z-10 flex h-13 w-13 items-center justify-center rounded-full transition-transform duration-150 hover:scale-[1.04] active:scale-[0.94] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
              isEraserActive ? 'text-blue-700' : 'text-slate-800 hover:text-slate-950'
            }`}
          >
            <Eraser className="h-5 w-5" strokeWidth={2.1} />
          </button>
        </div>
      </HudPositionWrapper>

      {/* Hide UI / Unhide Eye Button */}
      <HudPositionWrapper
        itemId="hideUi"
        layout={hudLayout.items.hideUi}
        viewportWidth={viewport.width}
        viewportHeight={viewport.height}
        hidden={false}
        hudEditing={hudEditing}
        selected={selectedHudItem === 'hideUi'}
        onSelectHudItem={onSelectHudItem}
        onMoveHudItem={onMoveHudItem}
      >
        <button
          type="button"
          onClick={onToggleHideUi}
          aria-label={uiHidden ? 'Show toolbar' : 'Hide toolbar'}
          title={uiHidden ? 'Show Toolbar' : 'Hide Toolbar (Fullscreen Clear Mode)'}
          className="glass-orb flex h-12 w-12 items-center justify-center rounded-full text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
        >
          {uiHidden ? (
            <Eye className="relative z-10 h-5 w-5" strokeWidth={2.2} />
          ) : (
            <EyeOff className="relative z-10 h-5 w-5" strokeWidth={2.2} />
          )}
        </button>
      </HudPositionWrapper>
    </nav>
  );
};
