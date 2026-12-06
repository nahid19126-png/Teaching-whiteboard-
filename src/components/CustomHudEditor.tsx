import React, { useRef, useState } from 'react';
import {
  Check,
  GripHorizontal,
  Hand,
  Laptop,
  LayoutGrid,
  Monitor,
  RotateCcw,
  SlidersHorizontal,
  Smartphone,
  Tablet,
  X,
} from 'lucide-react';
import {
  HUD_ITEM_META,
  HUD_ITEM_ORDER,
  HUD_MAX_SCALE,
  HUD_MIN_SCALE,
  HUD_PRESETS,
  clampHudScale,
  type HudItemId,
  type HudLayoutState,
  type HudPresetId,
} from '../utils/hudPresets';
import { WaveRulerSlider } from './WaveRulerSlider';

interface CustomHudEditorProps {
  open: boolean;
  draftLayout: HudLayoutState;
  selectedItemId: HudItemId;
  onSelectItem: (id: HudItemId) => void;
  onApplyPreset: (presetId: HudPresetId) => void;
  onScaleItem: (id: HudItemId, scale: number) => void;
  onScaleAll: (scale: number) => void;
  onResetDefault: () => void;
  onCancel: () => void;
  onSaveAndExit: () => void;
}

const PRESET_ICONS: Record<HudPresetId, React.ReactNode> = {
  default: <LayoutGrid className="h-4 w-4" strokeWidth={2} />,
  phone: <Smartphone className="h-4 w-4" strokeWidth={2} />,
  tablet: <Tablet className="h-4 w-4" strokeWidth={2} />,
  laptop: <Laptop className="h-4 w-4" strokeWidth={2} />,
  desktop: <Monitor className="h-4 w-4" strokeWidth={2} />,
  'left-handed': <Hand className="h-4 w-4" strokeWidth={2} />,
};

export const CustomHudEditor: React.FC<CustomHudEditorProps> = ({
  open,
  draftLayout,
  selectedItemId,
  onSelectItem,
  onApplyPreset,
  onScaleItem,
  onScaleAll,
  onResetDefault,
  onCancel,
  onSaveAndExit,
}) => {
  const [scaleScope, setScaleScope] = useState<'selected' | 'all'>('selected');
  const [panelOffset, setPanelOffset] = useState({ x: 0, y: 0 });
  const dragStateRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  if (!open) return null;

  const selectedMeta = HUD_ITEM_META[selectedItemId];
  const selectedScalePct = Math.round(
    clampHudScale(draftLayout.items[selectedItemId].scale) * 100
  );

  const avgScalePct = Math.round(
    (HUD_ITEM_ORDER.reduce(
      (sum, id) => sum + clampHudScale(draftLayout.items[id].scale),
      0
    ) /
      HUD_ITEM_ORDER.length) *
      100
  );

  const sliderValuePct =
    scaleScope === 'all' ? avgScalePct : selectedScalePct;

  const activePresetLabel =
    draftLayout.presetId === 'custom'
      ? 'Custom Layout'
      : HUD_PRESETS.find((p) => p.id === draftLayout.presetId)?.name ?? 'Custom';

  const handleHeaderPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    if (target.closest('button')) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origX: panelOffset.x,
      origY: panelOffset.y,
    };
  };

  const handleHeaderPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    e.stopPropagation();
    setPanelOffset({
      x: drag.origX + (e.clientX - drag.startX),
      y: drag.origY + (e.clientY - drag.startY),
    });
  };

  const handleHeaderPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    e.stopPropagation();
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    dragStateRef.current = null;
  };

  return (
    <section
      role="dialog"
      aria-label="Custom HUD Editor"
      data-testid="custom-hud-editor"
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      style={{
        transform: `translate(calc(-50% + ${panelOffset.x}px), calc(-50% + ${panelOffset.y}px))`,
      }}
      className="glass-panel fixed top-1/2 left-1/2 z-50 w-[min(92vw,540px)] max-h-[70vh] overflow-y-auto rounded-3xl p-4 sm:p-5"
    >
      {/* Draggable Header */}
      <div
        onPointerDown={handleHeaderPointerDown}
        onPointerMove={handleHeaderPointerMove}
        onPointerUp={handleHeaderPointerUp}
        onPointerCancel={handleHeaderPointerUp}
        style={{ touchAction: 'none' }}
        className="mb-3 flex cursor-grab items-center justify-between gap-2 active:cursor-grabbing"
      >
        <div className="flex items-center gap-2.5">
          <span className="glass-orb flex h-9 w-9 items-center justify-center rounded-full text-blue-700">
            <SlidersHorizontal className="relative z-10 h-4 w-4" strokeWidth={2.1} />
          </span>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-slate-900 sm:text-base">
                Custom HUD
              </h2>
              <span
                data-testid="hud-active-preset-badge"
                className="rounded-full border border-blue-200 bg-blue-50/90 px-2 py-0.5 text-[10.5px] font-semibold text-blue-700"
              >
                {activePresetLabel}
              </span>
            </div>
            <p className="flex items-center gap-1 text-[11px] text-slate-600">
              <GripHorizontal className="h-3 w-3 opacity-60" />
              <span>Pick a device preset or drag any button on screen</span>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onCancel}
          aria-label="Cancel Custom HUD"
          className="glass-orb flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-slate-700"
        >
          <X className="relative z-10 h-4 w-4" />
        </button>
      </div>

      {/* 1) Device HUD Templates / Presets */}
      <div className="mb-3.5">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-xs font-bold tracking-wide text-slate-700 uppercase">
            HUD Templates / Presets
          </h3>
          <span className="text-[11px] font-medium text-slate-500">
            One-tap screen layouts
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {HUD_PRESETS.map((preset) => {
            const isActive = draftLayout.presetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                data-testid={`hud-preset-${preset.id}`}
                onClick={() => onApplyPreset(preset.id)}
                aria-pressed={isActive}
                className={`group relative flex items-center gap-2.5 rounded-2xl p-2.5 text-left transition-all duration-150 active:scale-[0.97] ${
                  isActive
                    ? 'liquid-lens text-blue-800'
                    : 'glass-orb text-slate-800'
                }`}
              >
                <span
                  className={`relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border transition-colors ${
                    isActive
                      ? 'border-blue-300 bg-white/90 text-blue-700 shadow-sm'
                      : 'border-white/90 bg-white/75 text-slate-700'
                  }`}
                >
                  {PRESET_ICONS[preset.id]}
                </span>
                <div className="relative z-10 min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="truncate text-xs font-bold">
                      {preset.name}
                    </span>
                    <span className="font-mono-num shrink-0 rounded-full bg-slate-900/6 px-1.5 py-0.2 text-[9.5px] font-semibold">
                      {preset.scaleHint}
                    </span>
                  </div>
                  <div className="mt-0.5 truncate text-[10px] opacity-80">
                    {preset.subtitle}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2) Manual Size & Button Fine-Tuning */}
      <div className="glass-dock mb-4 rounded-2xl p-3">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1 rounded-full bg-slate-900/5 p-0.5">
            <button
              type="button"
              onClick={() => setScaleScope('selected')}
              aria-pressed={scaleScope === 'selected'}
              className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-all ${
                scaleScope === 'selected'
                  ? 'bg-white text-blue-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Selected: {selectedMeta.shortLabel}
            </button>
            <button
              type="button"
              onClick={() => setScaleScope('all')}
              aria-pressed={scaleScope === 'all'}
              className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-all ${
                scaleScope === 'all'
                  ? 'bg-white text-blue-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All Buttons
            </button>
          </div>

          <span className="text-[10.5px] font-medium text-slate-500">
            Drag buttons on canvas to move
          </span>
        </div>

        {/* Quick Button Selector Chips */}
        {scaleScope === 'selected' && (
          <div className="mb-2.5 flex flex-wrap gap-1.5">
            {HUD_ITEM_ORDER.map((id) => {
              const itemMeta = HUD_ITEM_META[id];
              const isSelected = selectedItemId === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onSelectItem(id)}
                  aria-pressed={isSelected}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition-all ${
                    isSelected
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'border border-white/80 bg-white/70 text-slate-700 hover:bg-white'
                  }`}
                >
                  {itemMeta.shortLabel}
                </button>
              );
            })}
          </div>
        )}

        <WaveRulerSlider
          id="hud-scale-slider"
          label={
            scaleScope === 'all'
              ? 'All HUD Buttons Size'
              : `${selectedMeta.label} Size`
          }
          min={Math.round(HUD_MIN_SCALE * 100)}
          max={Math.round(HUD_MAX_SCALE * 100)}
          step={5}
          value={sliderValuePct}
          formatValue={(v) => `${v}%`}
          readoutTestId="hud-scale-readout"
          onChange={(pct) => {
            const nextScale = pct / 100;
            if (scaleScope === 'all') {
              onScaleAll(nextScale);
            } else {
              onScaleItem(selectedItemId, nextScale);
            }
          }}
          tickCount={16}
          leftHint="75% Compact"
          centerHint="100% Standard"
          rightHint="150% Large"
        />
      </div>

      {/* 3) Footer Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onResetDefault}
          className="glass-orb flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800"
        >
          <RotateCcw className="relative z-10 h-3.5 w-3.5" />
          <span className="relative z-10">Reset Default</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="glass-orb rounded-xl px-3.5 py-2 text-xs font-semibold text-slate-700"
          >
            <span className="relative z-10">Cancel</span>
          </button>
          <button
            type="button"
            onClick={onSaveAndExit}
            className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-md shadow-blue-600/25 transition-all hover:bg-blue-700 active:scale-[0.96]"
          >
            <Check className="h-3.5 w-3.5" strokeWidth={2.4} />
            <span>Save &amp; Exit</span>
          </button>
        </div>
      </div>
    </section>
  );
};
