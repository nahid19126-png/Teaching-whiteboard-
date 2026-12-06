import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Compass,
  Cpu,
  Gauge,
  HardDrive,
  Layers,
  SlidersHorizontal,
  Sparkles,
  Unlock,
  X,
} from 'lucide-react';
import {
  MEMORY_MODE_OPTIONS,
  PROCESSOR_OPTIONS,
  RAM_OPTIONS,
  autoDetectDeviceConfig,
  computeSlideLimits,
  type DeviceConfig,
} from '../utils/deviceConfig';
import { HUD_PRESETS, type HudPresetId } from '../utils/hudPresets';

interface SettingsModalProps {
  open: boolean;
  config: DeviceConfig;
  currentHudPresetId: HudPresetId | 'custom';
  onSaveConfig: (next: DeviceConfig) => void;
  onOpenCustomHud: () => void;
  onOpenIntroPage: () => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  config,
  currentHudPresetId,
  onSaveConfig,
  onOpenCustomHud,
  onOpenIntroPage,
  onClose,
}) => {
  const [draft, setDraft] = useState<DeviceConfig>(config);
  const [detectedHint, setDetectedHint] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setDraft(config);
      setDetectedHint(null);
    }
  }, [open, config]);

  const draftLimits = useMemo(() => computeSlideLimits(draft), [draft]);

  if (!open) return null;

  const hudPresetLabel =
    currentHudPresetId === 'custom'
      ? 'Custom Layout'
      : HUD_PRESETS.find((p) => p.id === currentHudPresetId)?.name ?? 'Default';

  const handleAutoDetect = () => {
    const detected = autoDetectDeviceConfig();
    setDraft(detected);
    const detectedLimits = computeSlideLimits(detected);
    setDetectedHint(
      `Detected ${detectedLimits.profileSummary} · Max ${detectedLimits.maxSlides} slides`
    );
  };

  const handleSave = () => {
    onSaveConfig(draft);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-3.5 backdrop-blur-[2px] sm:p-5"
      onClick={onClose}
      role="presentation"
    >
      <section
        role="dialog"
        aria-label="Settings"
        onClick={(e) => e.stopPropagation()}
        onPointerDown={(e) => e.stopPropagation()}
        className="glass-panel flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-3xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-900/10 px-5 py-3.5">
          <div>
            <h2 className="text-base font-bold text-slate-900">Settings</h2>
            <p className="text-xs font-medium text-slate-600">
              Device Configuration, Slide Limits &amp; Workspace HUD
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Settings"
            className="glass-orb flex h-8 w-8 items-center justify-center rounded-full text-slate-700"
          >
            <X className="relative z-10 h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {/* Device Configuration & Performance Settings */}
          <div className="rounded-2xl border border-white/80 bg-white/60 p-4 shadow-[inset_0_1px_2px_rgba(255,255,255,0.9)]">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="glass-orb flex h-8 w-8 items-center justify-center rounded-full text-blue-700">
                  <Cpu className="relative z-10 h-4 w-4" />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Device Configuration &amp; Slide Limits
                  </h3>
                  <p className="text-[11px] font-medium text-slate-600">
                    Tune PDF / PPTX capacity for smooth teaching
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleAutoDetect}
                className="glass-orb flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-blue-700 transition-transform active:scale-95"
              >
                <Sparkles className="relative z-10 h-3.5 w-3.5" />
                <span className="relative z-10">Auto-Detect</span>
              </button>
            </div>

            {detectedHint && (
              <div
                data-testid="autodetect-hint"
                className="mb-3 rounded-xl border border-blue-200 bg-blue-50/80 px-3 py-1.5 text-xs font-medium text-blue-800"
              >
                {detectedHint}
              </div>
            )}

            {/* 1) RAM Selector */}
            <div className="mb-3.5">
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold tracking-wide text-slate-700 uppercase">
                <HardDrive className="h-3.5 w-3.5 text-slate-600" />
                <span>RAM</span>
              </label>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                {RAM_OPTIONS.map((opt) => {
                  const selected = draft.ram === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() =>
                        setDraft((prev) => ({ ...prev, ram: opt.id }))
                      }
                      className={`rounded-xl px-2 py-2 text-xs font-semibold transition-all ${
                        selected
                          ? 'liquid-lens text-blue-700'
                          : 'glass-orb text-slate-800 hover:bg-white/90'
                      }`}
                    >
                      <span className="relative z-10">{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2) Processor / Performance Tier */}
            <div className="mb-3.5">
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold tracking-wide text-slate-700 uppercase">
                <Gauge className="h-3.5 w-3.5 text-slate-600" />
                <span>Processor / Performance Tier</span>
              </label>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {PROCESSOR_OPTIONS.map((opt) => {
                  const selected = draft.processor === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() =>
                        setDraft((prev) => ({ ...prev, processor: opt.id }))
                      }
                      className={`rounded-xl px-3 py-2 text-xs font-semibold transition-all ${
                        selected
                          ? 'liquid-lens text-blue-700'
                          : 'glass-orb text-slate-800 hover:bg-white/90'
                      }`}
                    >
                      <span className="relative z-10">{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3) Storage / Memory Mode */}
            <div className="mb-3.5">
              <label className="mb-1.5 block text-xs font-bold tracking-wide text-slate-700 uppercase">
                Storage / Memory Mode
              </label>
              <div className="space-y-2">
                {MEMORY_MODE_OPTIONS.map((opt) => {
                  const selected = draft.memoryMode === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() =>
                        setDraft((prev) => ({ ...prev, memoryMode: opt.id }))
                      }
                      className={`flex w-full items-center justify-between rounded-2xl border px-3.5 py-2.5 text-left transition-all ${
                        selected
                          ? 'border-blue-400/80 bg-blue-50/85 ring-2 ring-blue-500/20'
                          : 'border-white/80 bg-white/70 hover:bg-white/90'
                      }`}
                    >
                      <div>
                        <div
                          className={`text-xs font-bold ${
                            selected ? 'text-blue-800' : 'text-slate-900'
                          }`}
                        >
                          {opt.label}
                        </div>
                        <div className="text-[11px] font-medium text-slate-600">
                          {opt.subtitle}
                        </div>
                      </div>
                      <span
                        className={`h-3.5 w-3.5 shrink-0 rounded-full border-2 ${
                          selected
                            ? 'border-blue-600 bg-blue-600'
                            : 'border-slate-300 bg-white'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Live Slide Capacity & Safe Batch Readout */}
            <div
              data-testid="slide-limits-summary"
              className="mb-3 grid grid-cols-2 gap-2.5 rounded-2xl border border-slate-200/80 bg-white/80 p-3"
            >
              <div>
                <div className="text-[10px] font-bold tracking-wide text-slate-500 uppercase">
                  Max Supported Slides
                </div>
                <div className="font-mono-num text-lg font-extrabold text-slate-900">
                  {draftLimits.maxSlides} slides
                </div>
              </div>
              <div>
                <div className="text-[10px] font-bold tracking-wide text-slate-500 uppercase">
                  Active Batch Window
                </div>
                <div className="font-mono-num flex items-center gap-1.5 text-lg font-extrabold text-blue-700">
                  <Layers className="h-4 w-4 shrink-0" />
                  <span>{draftLimits.activeBatchSize} / batch</span>
                </div>
              </div>
            </div>

            {/* Unlock More Slides Override Toggle */}
            <label className="flex cursor-pointer items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white/75 px-3.5 py-2.5">
              <div className="flex items-start gap-2.5">
                <Unlock className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <div>
                  <div className="text-xs font-bold text-slate-900">
                    Unlock More Slides
                  </div>
                  <p className="text-[11px] leading-snug text-slate-600">
                    Raise slide limit above hardware preset; heavy slides on low RAM
                    may reduce smoothness.
                  </p>
                </div>
              </div>
              <input
                type="checkbox"
                aria-label="Unlock More Slides"
                checked={draft.unlockMoreSlides}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    unlockMoreSlides: e.target.checked,
                  }))
                }
                className="mt-1 h-4 w-4 shrink-0 accent-blue-600"
              />
            </label>

            {draftLimits.warningNote && (
              <div className="mt-2.5 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/90 px-3 py-2 text-[11px] font-medium text-amber-900">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                <span>{draftLimits.warningNote}</span>
              </div>
            )}
          </div>

          {/* Custom HUD & Device Presets Card */}
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/80 bg-white/60 p-4 shadow-[inset_0_1px_2px_rgba(255,255,255,0.9)]">
            <div className="flex items-center gap-2.5">
              <span className="glass-orb flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-800">
                <SlidersHorizontal className="relative z-10 h-4 w-4" />
              </span>
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Custom HUD &amp; Device Presets
                </h3>
                <p className="text-[11px] font-medium text-slate-600">
                  Active Layout: <span className="font-semibold">{hudPresetLabel}</span>
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenCustomHud();
              }}
              className="glass-orb shrink-0 rounded-full px-3.5 py-2 text-xs font-semibold text-slate-900"
            >
              <span className="relative z-10">Customize HUD</span>
            </button>
          </div>

          {/* About / Intro Page Card */}
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/80 bg-white/60 p-4 shadow-[inset_0_1px_2px_rgba(255,255,255,0.9)]">
            <div className="flex items-center gap-2.5">
              <span className="glass-orb flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-blue-700">
                <Compass className="relative z-10 h-4 w-4" />
              </span>
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  About / Intro Page
                </h3>
                <p className="text-[11px] font-medium text-slate-600">
                  View features, quick-start tools &amp; startup preference
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenIntroPage();
              }}
              className="glass-orb shrink-0 rounded-full px-3.5 py-2 text-xs font-semibold text-slate-900"
            >
              <span className="relative z-10">Open Intro Page</span>
            </button>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-end gap-2.5 border-t border-slate-900/10 px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="glass-orb rounded-full px-4 py-2 text-xs font-semibold text-slate-700"
          >
            <span className="relative z-10">Cancel</span>
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="rounded-full bg-blue-600 px-5 py-2 text-xs font-bold text-white shadow-sm transition-colors hover:bg-blue-700 active:scale-95"
          >
            Save Settings
          </button>
        </div>
      </section>
    </div>
  );
};
