import React from 'react';
import { Maximize2, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import type { AnchoredPopoverPosition } from '../utils/hudPresets';
import { useAnimatedOpen } from '../utils/useAnimatedOpen';
import { WaveRulerSlider } from './WaveRulerSlider';

interface ZoomPopoverProps {
  open: boolean;
  zoomPercent: number;
  pinchSensitivity: number;
  anchorPosition?: AnchoredPopoverPosition;
  onSensitivityChange: (value: number) => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetZoom: () => void;
  onResetPan: () => void;
}

export const ZoomPopover: React.FC<ZoomPopoverProps> = ({
  open,
  zoomPercent,
  pinchSensitivity,
  anchorPosition,
  onSensitivityChange,
  onZoomIn,
  onZoomOut,
  onResetZoom,
  onResetPan,
}) => {
  const { shouldRender, isVisible } = useAnimatedOpen(open, 200);
  if (!shouldRender) return null;

  const isPlacedAbove = anchorPosition?.placement === 'above';

  return (
    <section
      role="dialog"
      aria-label="Zoom Controls"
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
      className={`glass-panel fixed z-40 w-72 rounded-3xl p-4 transition-all duration-200 ${
        anchorPosition
          ? isPlacedAbove
            ? 'origin-bottom'
            : 'origin-top'
          : 'top-18 right-4 origin-top-right sm:right-6'
      } ${
        isVisible
          ? 'translate-y-0 scale-100 opacity-100 ease-out'
          : `pointer-events-none scale-95 opacity-0 ease-in ${
              isPlacedAbove ? 'translate-y-2' : '-translate-y-2'
            }`
      }`}
    >
      <div className="mb-3 flex items-center justify-between">
        <span className="text-xs font-semibold text-slate-800">Canvas Zoom</span>
        <span className="font-mono-num text-xs font-semibold text-blue-600">
          {zoomPercent}%
        </span>
      </div>

      {/* Left-to-Right Liquid Glass circular zoom buttons */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onZoomOut}
          aria-label="Zoom Out"
          className="flex flex-col items-center gap-1.5"
        >
          <span className="glass-orb flex h-11 w-11 items-center justify-center rounded-full text-slate-900">
            <ZoomOut className="relative z-10 h-4 w-4" />
          </span>
          <span className="text-[11px] font-medium text-slate-600">Zoom Out</span>
        </button>

        <button
          type="button"
          onClick={onResetZoom}
          aria-label="Reset 100%"
          className="flex flex-col items-center gap-1.5"
        >
          <span className="glass-orb flex h-11 w-11 items-center justify-center rounded-full text-slate-900">
            <RotateCcw className="relative z-10 h-4 w-4" />
          </span>
          <span className="text-[11px] font-medium text-slate-600">Reset 100%</span>
        </button>

        <button
          type="button"
          onClick={onZoomIn}
          aria-label="Zoom In"
          className="flex flex-col items-center gap-1.5"
        >
          <span className="glass-orb flex h-11 w-11 items-center justify-center rounded-full text-slate-900">
            <ZoomIn className="relative z-10 h-4 w-4" />
          </span>
          <span className="text-[11px] font-medium text-slate-600">Zoom In</span>
        </button>

        <button
          type="button"
          onClick={onResetPan}
          aria-label="Center View"
          className="flex flex-col items-center gap-1.5"
        >
          <span className="glass-orb flex h-11 w-11 items-center justify-center rounded-full text-slate-900">
            <Maximize2 className="relative z-10 h-4 w-4" />
          </span>
          <span className="text-[11px] font-medium text-slate-600">Center</span>
        </button>
      </div>

      {/* Two-Finger Zoom & Pan Wave-Tick Ruler Slider */}
      <div className="mt-3.5 border-t border-slate-900/10 pt-3">
        <WaveRulerSlider
          id="two-finger-sensitivity-slider"
          label="Two-Finger Sensitivity"
          min={0.5}
          max={2.5}
          step={0.1}
          value={pinchSensitivity}
          formatValue={(v) => `${v.toFixed(1)}x`}
          onChange={onSensitivityChange}
          readoutTestId="sensitivity-readout"
          tickCount={21}
          leftHint="0.5x Slow"
          centerHint="1.0x Normal"
          rightHint="2.5x Fast"
        />
      </div>

      <p className="mt-2.5 border-t border-slate-900/10 pt-2 text-[11px] leading-snug text-slate-600">
        Hands-Free: Pinch with 2 fingers to zoom or drag with 2 fingers to pan anytime while drawing.
      </p>
    </section>
  );
};
