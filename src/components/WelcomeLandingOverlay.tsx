import React, { useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  Cpu,
  Download,
  FileText,
  FileUp,
  FolderOpen,
  PenTool,
  SlidersHorizontal,
  WifiOff,
} from 'lucide-react';
import { useAnimatedOpen } from '../utils/useAnimatedOpen';

interface WelcomeLandingOverlayProps {
  open: boolean;
  hideOnStartup: boolean;
  onToggleHideOnStartup: (next: boolean) => void;
  onLaunchBoard: () => void;
  onImportPdfPpt: () => void;
  onOpenSavedProject: () => void;
  onInstallOfflineApp: () => void;
}

interface BentoFeature {
  num: string;
  title: string;
  description: string;
  icon: React.ReactNode;
  accentClass: string;
}

const BENTO_FEATURES: ReadonlyArray<BentoFeature> = [
  {
    num: '01',
    title: '6 Precision Pens & Smart Eraser',
    description:
      'Fountain, marker, highlighter, calligraphy, and object/stroke eraser with wave-tick ruler sliders.',
    icon: <PenTool className="h-5 w-5" strokeWidth={1.9} />,
    accentClass: 'text-blue-700',
  },
  {
    num: '02',
    title: 'PDF & PPTX Presentation Ready',
    description:
      'Import multi-page slides, annotate live on top, and export back to PDF, PPTX, PNG, or JPG.',
    icon: <FileText className="h-5 w-5" strokeWidth={1.9} />,
    accentClass: 'text-indigo-700',
  },
  {
    num: '03',
    title: 'Custom HUD & Device Presets',
    description:
      'Move and resize every button freely or pick 1-tap layouts for Phone, Tablet, Laptop, and PC.',
    icon: <SlidersHorizontal className="h-5 w-5" strokeWidth={1.9} />,
    accentClass: 'text-sky-700',
  },
  {
    num: '04',
    title: 'Shapes, Graphs & Custom Templates',
    description:
      'Drag-to-draw geometry, custom arrows, mathematical graphs, and reusable chart templates.',
    icon: <BarChart3 className="h-5 w-5" strokeWidth={1.9} />,
    accentClass: 'text-violet-700',
  },
  {
    num: '05',
    title: 'Hardware-Aware Performance',
    description:
      'Built-in RAM & processor tuning with smart batch-loading so large presentations never lag.',
    icon: <Cpu className="h-5 w-5" strokeWidth={1.9} />,
    accentClass: 'text-amber-700',
  },
  {
    num: '06',
    title: '100% Offline Capable',
    description:
      'Install directly to your device and teach or draw anywhere—even with zero internet connection.',
    icon: <WifiOff className="h-5 w-5" strokeWidth={1.9} />,
    accentClass: 'text-emerald-700',
  },
];

export const WelcomeLandingOverlay: React.FC<WelcomeLandingOverlayProps> = ({
  open,
  hideOnStartup,
  onToggleHideOnStartup,
  onLaunchBoard,
  onImportPdfPpt,
  onOpenSavedProject,
  onInstallOfflineApp,
}) => {
  const { shouldRender, isVisible } = useAnimatedOpen(open, 240);
  const [logoError, setLogoError] = useState(false);

  if (!shouldRender) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Welcome to Smart Drawing and Teaching Board"
      data-testid="welcome-landing-overlay"
      onPointerDown={(e) => e.stopPropagation()}
      className={`fixed inset-0 z-[45] touch-pan-y overflow-y-auto transition-all duration-240 ${
        isVisible
          ? 'opacity-100 scale-100 ease-out'
          : 'pointer-events-none opacity-0 scale-[0.985] ease-in'
      }`}
    >
      {/* Subtle Frosted Canvas Preview & Ambient Light Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-slate-50/75 backdrop-blur-xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 opacity-55 [background-image:radial-gradient(#cbd5e1_1.25px,transparent_1.25px)] [background-size:26px_26px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(62%_48%_at_18%_12%,rgba(191,219,254,0.45),transparent_70%),radial-gradient(50%_45%_at_85%_18%,rgba(224,231,255,0.42),transparent_72%),radial-gradient(55%_45%_at_55%_92%,rgba(226,232,240,0.5),transparent_70%)]"
      />

      {/* Centered Editorial Container */}
      <div className="relative mx-auto flex min-h-full w-full max-w-6xl flex-col justify-between px-4 py-6 sm:px-8 sm:py-8">
        {/* Minimal Quiet Header */}
        <header className="mb-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="glass-orb flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl p-1">
              {!logoError ? (
                <img
                  src="./pwa-192x192.png"
                  alt="Smart Drawing & Teaching Board Logo"
                  referrerPolicy="no-referrer"
                  onError={() => setLogoError(true)}
                  className="h-full w-full rounded-xl object-cover"
                />
              ) : (
                <PenTool className="h-5 w-5 text-blue-700" strokeWidth={2} />
              )}
            </div>
            <span className="text-sm font-bold tracking-tight text-slate-900 whitespace-nowrap">
              Smart Board
            </span>
          </div>
        </header>

        {/* Main Content Stack */}
        <div className="my-auto space-y-5">
          {/* Liquid Glass Hero Card */}
          <section className="glass-panel rounded-3xl px-6 py-7 sm:px-10 sm:py-9">
            <div className="mx-auto max-w-3xl text-center">
              <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/90 bg-white/75 px-3.5 py-1 text-xs font-semibold text-slate-700 shadow-xs">
                <span className="font-mono-num">v1.0 • Offline PWA</span>
              </div>

              <h1 className="bg-gradient-to-br from-slate-950 via-slate-800 to-blue-800 bg-clip-text text-[clamp(1.9rem,3.8vw,3.15rem)] leading-[1.12] font-bold tracking-tight text-transparent text-balance">
                Smart Drawing &amp; Teaching Board
              </h1>

              <p className="mx-auto mt-3.5 max-w-2xl text-[15px] leading-relaxed font-medium text-slate-700 sm:text-base">
                A complete, offline-capable digital smart board built for seamless
                teaching, live presentations, and effortless creativity.
              </p>

              {/* Primary CTA + Quick Action Row */}
              <div className="mt-6 flex flex-col items-center gap-3.5">
                <button
                  type="button"
                  onClick={onLaunchBoard}
                  className="group relative inline-flex min-h-[46px] items-center justify-center gap-2.5 rounded-full bg-gradient-to-b from-blue-600 to-blue-700 px-7 py-3 text-sm font-bold text-white shadow-[0_12px_28px_rgba(37,99,235,0.28),inset_0_1.5px_2px_rgba(255,255,255,0.45)] transition-all duration-180 hover:-translate-y-0.5 hover:from-blue-500 hover:to-blue-700 hover:shadow-[0_16px_34px_rgba(37,99,235,0.34)] active:scale-[0.96] whitespace-nowrap shrink-0"
                >
                  <span>Launch Smart Board</span>
                  <ArrowRight className="h-4 w-4 transition-transform duration-180 group-hover:translate-x-0.5" />
                </button>

                <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={onImportPdfPpt}
                    className="glass-orb inline-flex min-h-[42px] items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold text-slate-800 whitespace-nowrap shrink-0"
                  >
                    <FileUp className="relative z-10 h-4 w-4 text-blue-700" />
                    <span className="relative z-10">Import PDF / PPT</span>
                  </button>

                  <button
                    type="button"
                    onClick={onOpenSavedProject}
                    className="glass-orb inline-flex min-h-[42px] items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold text-slate-800 whitespace-nowrap shrink-0"
                  >
                    <FolderOpen className="relative z-10 h-4 w-4 text-indigo-700" />
                    <span className="relative z-10">Open Saved Project</span>
                  </button>

                  <button
                    type="button"
                    onClick={onInstallOfflineApp}
                    className="glass-orb inline-flex min-h-[42px] items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold text-slate-800 whitespace-nowrap shrink-0"
                  >
                    <Download className="relative z-10 h-4 w-4 text-emerald-700" />
                    <span className="relative z-10">Install Offline App</span>
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* 3x2 / 2x3 Liquid Glass Feature Showcase Bento Grid */}
          <section
            aria-label="Core Features"
            className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3"
          >
            {BENTO_FEATURES.map((feat) => (
              <article
                key={feat.num}
                className="glass-dock flex flex-col justify-between rounded-2xl p-4 sm:p-5 transition-transform duration-180 hover:-translate-y-0.5"
              >
                <div>
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <span
                      className={`liquid-lens relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${feat.accentClass}`}
                    >
                      <span className="relative z-10">{feat.icon}</span>
                    </span>
                    <span className="font-mono-num text-xs font-semibold text-slate-400">
                      {feat.num}
                    </span>
                  </div>
                  <h2 className="text-[15px] font-bold tracking-tight text-slate-900">
                    {feat.title}
                  </h2>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-slate-600">
                    {feat.description}
                  </p>
                </div>
              </article>
            ))}
          </section>
        </div>

        {/* Footer Return-User Control Bar */}
        <footer className="mt-6 flex flex-wrap items-center justify-between gap-3 px-1">
          <label className="glass-orb inline-flex cursor-pointer items-center gap-2.5 rounded-full px-4 py-2 text-xs font-semibold text-slate-800 select-none">
            <input
              type="checkbox"
              checked={hideOnStartup}
              onChange={(e) => onToggleHideOnStartup(e.target.checked)}
              aria-label="Don't show on startup"
              className="relative z-10 h-4 w-4 cursor-pointer accent-blue-600"
            />
            <span className="relative z-10">Don&apos;t show on startup</span>
          </label>

          <span className="text-xs font-medium text-slate-500">
            Stylus, touch &amp; desktop ready · Reopen anytime via Main Menu → Settings
          </span>
        </footer>
      </div>
    </div>
  );
};
