import React from 'react';
import { Check, Eraser, SquareDashed, Trash2, X } from 'lucide-react';
import type { EraserSettings } from '../types/board';
import type { AnchoredPopoverPosition } from '../utils/hudPresets';
import { useAnimatedOpen } from '../utils/useAnimatedOpen';
import { WaveRulerSlider } from './WaveRulerSlider';

interface EraserPanelProps {
  open: boolean;
  settings: EraserSettings;
  anchorPosition?: AnchoredPopoverPosition;
  onChange: (next: Partial<EraserSettings>) => void;
  onSelectAreaMode: () => void;
  onClearAll: () => void;
  onClose: () => void;
}

export const EraserPanel: React.FC<EraserPanelProps> = ({
  open,
  settings,
  anchorPosition,
  onChange,
  onSelectAreaMode,
  onClearAll,
  onClose,
}) => {
  const { shouldRender, isVisible } = useAnimatedOpen(open, 200);
  if (!shouldRender) return null;

  const isAreaMode = settings.mode === 'area';
  const isPlacedBelow = anchorPosition?.placement === 'below';

  return (
    <section
      role="dialog"
      aria-label="Eraser Panel"
      aria-hidden={!isVisible}
      onPointerDown={(e) => e.stopPropagation()}
      style={
        anchorPosition
          ? {
              left: `${anchorPosition.left}px`,
              top: `${anchorPosition.top}px`,
            }
          : undefined
      }
      className={`glass-panel fixed z-40 w-[min(92vw,324px)] rounded-3xl p-4 transition-all duration-200 ${
        anchorPosition
          ? isPlacedBelow
            ? 'origin-top'
            : 'origin-bottom'
          : 'bottom-22 left-1/2 -translate-x-1/2 origin-bottom'
      } ${
        isVisible
          ? 'translate-y-0 scale-100 opacity-100 ease-out'
          : `pointer-events-none scale-95 opacity-0 ease-in ${
              isPlacedBelow ? '-translate-y-3' : 'translate-y-3'
            }`
      }`}
    >
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-base font-semibold text-slate-900">Eraser Panel</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Eraser Panel"
          className="glass-orb flex h-8 w-8 items-center justify-center rounded-full text-slate-700"
        >
          <X className="relative z-10 h-4 w-4" />
        </button>
      </div>

      {/* Wave-Tick Ruler Size Slider */}
      <div className="mb-3.5">
        <WaveRulerSlider
          id="eraser-size-slider"
          label="Size"
          min={6}
          max={80}
          step={1}
          value={settings.size}
          formatValue={(v) => `${v}px`}
          onChange={(v) => onChange({ size: v })}
        />
      </div>

      {/* Mode Selector with Gliding Liquid Glass Lens + Clear All */}
      <div className="space-y-2">
        <div className="glass-dock relative rounded-2xl p-1">
          <div
            aria-hidden="true"
            className="liquid-lens pointer-events-none absolute top-1 right-1 left-1 h-10 rounded-xl transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{
              transform: `translateY(${isAreaMode ? 44 : 0}px)`,
            }}
          />

          <button
            type="button"
            onClick={() => {
              onChange({ mode: 'normal' });
              onClose();
            }}
            className={`relative z-10 flex h-10 w-full items-center justify-between rounded-xl px-3 text-left text-sm font-medium transition-colors ${
              !isAreaMode ? 'font-semibold text-blue-700' : 'text-slate-700 hover:text-slate-950'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Eraser className="h-4 w-4" />
              <span>Normal Eraser</span>
            </span>
            {!isAreaMode && <Check className="h-4 w-4 text-blue-600" />}
          </button>

          <button
            type="button"
            onClick={() => {
              onSelectAreaMode();
              onClose();
            }}
            className={`relative z-10 mt-1 flex h-10 w-full items-center justify-between rounded-xl px-3 text-left text-sm font-medium transition-colors ${
              isAreaMode ? 'font-semibold text-blue-700' : 'text-slate-700 hover:text-slate-950'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <SquareDashed className="h-4 w-4" />
              <span>Erase Selected Area</span>
            </span>
            {isAreaMode && <Check className="h-4 w-4 text-blue-600" />}
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            onClearAll();
            onClose();
          }}
          className="flex w-full items-center gap-2.5 rounded-2xl border border-white/80 bg-red-50/75 px-3.5 py-2.5 text-left text-sm font-semibold text-red-600 shadow-sm backdrop-blur-md transition-all hover:bg-red-100/80 active:scale-[0.97]"
        >
          <Trash2 className="h-4 w-4" />
          <span>Clear All</span>
        </button>
      </div>

      {/* Pointer arrow toward Eraser button */}
      <div
        className={`pointer-events-none absolute h-4 w-4 -translate-x-1/2 rotate-45 bg-white/80 backdrop-blur-md ${
          isPlacedBelow
            ? '-top-2 border-t border-l border-white/80'
            : '-bottom-2 border-r border-b border-white/80'
        }`}
        style={{
          left: anchorPosition ? `${Math.min(296, anchorPosition.pointerOffsetX + 30)}px` : '58%',
        }}
        aria-hidden="true"
      />
    </section>
  );
};
