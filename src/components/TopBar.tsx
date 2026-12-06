import React from 'react';
import { Redo2, Undo2, ZoomIn } from 'lucide-react';
import type { HudItemId, HudItemLayout, HudLayoutState } from '../utils/hudPresets';
import { HudPositionWrapper } from './HudPositionWrapper';

interface TopBarProps {
  uiHidden: boolean;
  canUndo: boolean;
  canRedo: boolean;
  layerPanelOpen: boolean;
  zoomPanelOpen: boolean;
  zoomPercent: number;
  hudLayout: HudLayoutState;
  viewport: { width: number; height: number };
  hudEditing: boolean;
  selectedHudItem: HudItemId;
  onSelectHudItem: (id: HudItemId) => void;
  onMoveHudItem: (id: HudItemId, next: HudItemLayout) => void;
  onToggleLayerPanel: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onToggleZoomPanel: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  uiHidden,
  canUndo,
  canRedo,
  layerPanelOpen,
  zoomPanelOpen,
  zoomPercent,
  hudLayout,
  viewport,
  hudEditing,
  selectedHudItem,
  onSelectHudItem,
  onMoveHudItem,
  onToggleLayerPanel,
  onUndo,
  onRedo,
  onToggleZoomPanel,
}) => {
  return (
    <header aria-label="Top board controls">
      {/* Pages & Layers Button */}
      <HudPositionWrapper
        itemId="pages"
        layout={hudLayout.items.pages}
        viewportWidth={viewport.width}
        viewportHeight={viewport.height}
        hidden={uiHidden}
        hudEditing={hudEditing}
        selected={selectedHudItem === 'pages'}
        onSelectHudItem={onSelectHudItem}
        onMoveHudItem={onMoveHudItem}
      >
        <button
          type="button"
          onClick={onToggleLayerPanel}
          aria-label="Pages and Layers"
          aria-expanded={layerPanelOpen}
          title="Pages & Layers"
          className={`glass-orb flex h-12 w-12 items-center justify-center rounded-full text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
            layerPanelOpen ? 'glass-orb-active text-blue-700' : ''
          }`}
        >
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className="relative z-10"
          >
            <line x1="4" y1="6" x2="14" y2="6" />
            <line x1="4" y1="12" x2="20" y2="12" />
            <polyline points="16 8 20 12 16 16" />
            <line x1="4" y1="18" x2="14" y2="18" />
          </svg>
        </button>
      </HudPositionWrapper>

      {/* Undo (left) & Redo (right) inside Liquid Glass Dock */}
      <HudPositionWrapper
        itemId="undoRedo"
        layout={hudLayout.items.undoRedo}
        viewportWidth={viewport.width}
        viewportHeight={viewport.height}
        hidden={uiHidden}
        hudEditing={hudEditing}
        selected={selectedHudItem === 'undoRedo'}
        onSelectHudItem={onSelectHudItem}
        onMoveHudItem={onMoveHudItem}
      >
        <div className="glass-dock flex items-center gap-2 rounded-full p-1.5">
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            aria-label="Undo"
            title="Undo"
            className={`glass-orb flex h-11 w-11 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
              canUndo
                ? 'text-slate-900'
                : 'cursor-not-allowed text-slate-400 opacity-65 shadow-none'
            }`}
          >
            <Undo2 className="relative z-10 h-5 w-5" strokeWidth={2.1} />
          </button>

          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            aria-label="Redo"
            title="Redo"
            className={`glass-orb flex h-11 w-11 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
              canRedo
                ? 'text-slate-900'
                : 'cursor-not-allowed text-slate-400 opacity-65 shadow-none'
            }`}
          >
            <Redo2 className="relative z-10 h-5 w-5" strokeWidth={2.1} />
          </button>
        </div>
      </HudPositionWrapper>

      {/* Zoom Button (Magnifying glass with +) */}
      <HudPositionWrapper
        itemId="zoom"
        layout={hudLayout.items.zoom}
        viewportWidth={viewport.width}
        viewportHeight={viewport.height}
        hidden={uiHidden}
        hudEditing={hudEditing}
        selected={selectedHudItem === 'zoom'}
        onSelectHudItem={onSelectHudItem}
        onMoveHudItem={onMoveHudItem}
      >
        <button
          type="button"
          onClick={onToggleZoomPanel}
          aria-label={`Zoom controls (${zoomPercent}%)`}
          aria-expanded={zoomPanelOpen}
          title={`Zoom (${zoomPercent}%)`}
          className={`glass-orb flex h-12 w-12 items-center justify-center rounded-full text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
            zoomPanelOpen ? 'glass-orb-active text-blue-700' : ''
          }`}
        >
          <ZoomIn className="relative z-10 h-5 w-5" strokeWidth={2.1} />
        </button>
      </HudPositionWrapper>
    </header>
  );
};
