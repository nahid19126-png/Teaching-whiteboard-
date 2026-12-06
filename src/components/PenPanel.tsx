import React from 'react';
import {
  Highlighter,
  PenTool,
  Radio,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import { PEN_COLORS, type PenSettings, type PenType } from '../types/board';
import type { AnchoredPopoverPosition } from '../utils/hudPresets';
import { useAnimatedOpen } from '../utils/useAnimatedOpen';
import { WaveRulerSlider } from './WaveRulerSlider';

interface PenPanelProps {
  open: boolean;
  settings: PenSettings;
  customColors?: string[];
  anchorPosition?: AnchoredPopoverPosition;
  onChange: (next: Partial<PenSettings>) => void;
  onClose: () => void;
}

const PEN_TYPES: Array<{
  id: PenType;
  label: string;
  renderIcon: (active: boolean) => React.ReactNode;
}> = [
  {
    id: 'pen',
    label: 'Pen',
    renderIcon: () => <PenTool className="h-5 w-5" strokeWidth={2} />,
  },
  {
    id: 'highlighter',
    label: 'Highlighter',
    renderIcon: () => <Highlighter className="h-5 w-5" strokeWidth={2} />,
  },
  {
    id: 'marker',
    label: 'Marker',
    renderIcon: () => (
      <svg
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M12 19l7-7 3 3-7 7-3-3z" />
        <path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z" />
        <path d="M2 2l7.586 7.586" />
      </svg>
    ),
  },
  {
    id: 'magic',
    label: 'Magic Pen',
    renderIcon: () => <Sparkles className="h-5 w-5" strokeWidth={2} />,
  },
  {
    id: 'star',
    label: 'Star Pen',
    renderIcon: () => <Star className="h-5 w-5" strokeWidth={2} />,
  },
  {
    id: 'laser',
    label: 'Laser Pen',
    renderIcon: () => <Radio className="h-5 w-5" strokeWidth={2} />,
  },
];

export const PenPanel: React.FC<PenPanelProps> = ({
  open,
  settings,
  customColors = [],
  anchorPosition,
  onChange,
  onClose,
}) => {
  const { shouldRender, isVisible } = useAnimatedOpen(open, 200);
  if (!shouldRender) return null;

  const allColors = [
    ...PEN_COLORS,
    ...customColors.map((hex) => ({ name: hex, hex })),
  ];

  const activePenIndex = Math.max(
    0,
    PEN_TYPES.findIndex((p) => p.id === settings.penType)
  );

  const isPlacedBelow = anchorPosition?.placement === 'below';

  return (
    <section
      role="dialog"
      aria-label="Pen Panel"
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
      className={`glass-panel fixed z-40 w-[min(95vw,476px)] rounded-3xl p-4 transition-all duration-200 ${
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
      {/* Header */}
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-slate-900">Pen Panel</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Pen Panel"
          className="glass-orb flex h-8 w-8 items-center justify-center rounded-full text-slate-700"
        >
          <X className="relative z-10 h-4 w-4" />
        </button>
      </div>

      {/* All 6 Pens — Single crisp Left-to-Right row with gliding Liquid Glass Lens */}
      <div className="glass-dock relative mb-4 rounded-2xl p-2">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-2 left-2 flex w-[calc(100%-16px)]"
        >
          <div
            className="flex w-1/6 justify-center transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{ transform: `translateX(${activePenIndex * 100}%)` }}
          >
            <span className="liquid-lens relative block h-11 w-11 rounded-full" />
          </div>
        </div>

        <div className="relative z-10 grid grid-cols-6 gap-1">
          {PEN_TYPES.map((pen) => {
            const active = settings.penType === pen.id;
            return (
              <button
                key={pen.id}
                type="button"
                onClick={() => onChange({ penType: pen.id })}
                aria-pressed={active}
                className="group flex flex-col items-center gap-1 text-center focus-visible:outline-none"
              >
                <span
                  className={`flex h-11 w-11 items-center justify-center rounded-full transition-transform duration-150 group-hover:scale-105 group-active:scale-95 ${
                    active ? 'text-blue-700' : 'text-slate-700'
                  }`}
                >
                  {pen.renderIcon(active)}
                </span>
                <span
                  className={`text-[10.5px] leading-tight whitespace-nowrap ${
                    active ? 'font-semibold text-blue-700' : 'font-medium text-slate-600'
                  }`}
                >
                  {pen.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Pen Size Wave-Tick Ruler Slider */}
      <div className="mb-3">
        <WaveRulerSlider
          id="pen-size-slider"
          label="Pen Size"
          min={1}
          max={40}
          step={1}
          value={settings.size}
          formatValue={(v) => `${v}px`}
          onChange={(v) => onChange({ size: v })}
          labelTrailing={
            <span
              className="inline-block rounded-full border border-white shadow-sm ring-1 ring-slate-900/10"
              style={{
                width: Math.min(20, Math.max(5, settings.size)),
                height: Math.min(20, Math.max(5, settings.size)),
                backgroundColor: settings.color,
                opacity: settings.opacity,
              }}
              aria-hidden="true"
            />
          }
        />
      </div>

      {/* Pen Opacity Wave-Tick Ruler Slider */}
      <div className="mb-3.5">
        <WaveRulerSlider
          id="pen-opacity-slider"
          label="Pen Opacity"
          min={10}
          max={100}
          step={1}
          value={Math.round(settings.opacity * 100)}
          formatValue={(v) => `${v}%`}
          onChange={(v) => onChange({ opacity: v / 100 })}
        />
      </div>

      {/* 8 Colors — Left-to-Right */}
      <div>
        <span className="mb-2 block text-xs font-semibold text-slate-700">
          Pen Colors
        </span>
        <div className="flex flex-wrap items-center justify-start gap-2.5">
          {allColors.map((c) => {
            const active = settings.color.toLowerCase() === c.hex.toLowerCase();
            return (
              <button
                key={c.hex}
                type="button"
                onClick={() => onChange({ color: c.hex })}
                aria-label={`Color ${c.name}`}
                aria-pressed={active}
                title={c.name}
                className={`relative h-8 w-8 rounded-full border transition-transform duration-150 active:scale-90 ${
                  active
                    ? 'scale-110 border-white ring-2 ring-blue-500 ring-offset-2 shadow-[0_6px_14px_rgba(37,99,235,0.28)]'
                    : 'border-white/90 shadow-[0_3px_8px_rgba(15,23,42,0.16),inset_0_1.5px_2px_rgba(255,255,255,0.45)] hover:scale-105'
                }`}
                style={{ backgroundColor: c.hex }}
              />
            );
          })}
        </div>
      </div>

      {/* Pointer arrow toward Pen button */}
      <div
        className={`pointer-events-none absolute h-4 w-4 -translate-x-1/2 rotate-45 bg-white/80 backdrop-blur-md ${
          isPlacedBelow
            ? '-top-2 border-t border-l border-white/80'
            : '-bottom-2 border-r border-b border-white/80'
        }`}
        style={{
          left: anchorPosition ? `${Math.max(24, anchorPosition.pointerOffsetX - 30)}px` : '42%',
        }}
        aria-hidden="true"
      />
    </section>
  );
};
