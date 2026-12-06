import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  FolderDown,
  Globe,
  Image as ImageIcon,
  MoreVertical,
  Share,
  Smartphone,
  X,
} from 'lucide-react';
import {
  APP_DOWNLOAD_CONFIG,
  PEN_COLORS,
  type BackgroundKind,
} from '../types/board';
import { WaveRulerSlider } from './WaveRulerSlider';

/* =========================================================
 * Export Format Modal (PDF, PNG, JPG, PPT)
 * ========================================================= */
interface ExportModalProps {
  open: boolean;
  pageCount: number;
  onExportPDF: () => void;
  onExportPNG: () => void;
  onExportJPG: () => void;
  onExportPPT: () => void;
  onExportProjectJson: () => void;
  onClose: () => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  open,
  pageCount,
  onExportPDF,
  onExportPNG,
  onExportJPG,
  onExportPPT,
  onExportProjectJson,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <section
        role="dialog"
        aria-label="Export Board"
        onClick={(e) => e.stopPropagation()}
        onPointerDown={(e) => e.stopPropagation()}
        className="glass-panel w-full max-w-sm rounded-3xl p-5"
      >
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Export Notes</h2>
            <p className="text-xs text-slate-600">
              PDF &amp; PPT include all {pageCount} {pageCount === 1 ? 'page' : 'pages'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Export Modal"
            className="glass-orb flex h-8 w-8 items-center justify-center rounded-full text-slate-700"
          >
            <X className="relative z-10 h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => {
              onExportPDF();
              onClose();
            }}
            className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 text-left shadow-sm transition-colors hover:bg-slate-50"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-red-50 text-red-600">
              <FileText className="h-5 w-5" />
            </span>
            <div>
              <div className="text-sm font-semibold text-slate-900">PDF</div>
              <div className="text-[11px] text-slate-500">Document</div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              onExportPNG();
              onClose();
            }}
            className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 text-left shadow-sm transition-colors hover:bg-slate-50"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-50 text-blue-600">
              <ImageIcon className="h-5 w-5" />
            </span>
            <div>
              <div className="text-sm font-semibold text-slate-900">PNG</div>
              <div className="text-[11px] text-slate-500">Crisp Image</div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              onExportJPG();
              onClose();
            }}
            className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 text-left shadow-sm transition-colors hover:bg-slate-50"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
              <ImageIcon className="h-5 w-5" />
            </span>
            <div>
              <div className="text-sm font-semibold text-slate-900">JPG</div>
              <div className="text-[11px] text-slate-500">Compact Photo</div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              onExportPPT();
              onClose();
            }}
            className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 text-left shadow-sm transition-colors hover:bg-slate-50"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-orange-50 text-orange-600">
              <FileSpreadsheet className="h-5 w-5" />
            </span>
            <div>
              <div className="text-sm font-semibold text-slate-900">PPT</div>
              <div className="text-[11px] text-slate-500">PowerPoint</div>
            </div>
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            onExportProjectJson();
            onClose();
          }}
          className="mt-3 flex w-full items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 text-left shadow-sm transition-colors hover:bg-slate-50"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-indigo-50 text-indigo-600">
            <FolderDown className="h-5 w-5" />
          </span>
          <div>
            <div className="text-sm font-semibold text-slate-900">
              Board Project File (.board.json)
            </div>
            <div className="text-[11px] text-slate-500">
              Editable multi-page backup to reopen anytime
            </div>
          </div>
        </button>
      </section>
    </div>
  );
};

/* =========================================================
 * Background Color Picker Modal
 * ========================================================= */
interface BgModalProps {
  open: boolean;
  currentBg: BackgroundKind;
  onSelectBg: (bg: BackgroundKind) => void;
  onClose: () => void;
}

const BG_OPTIONS: Array<{ id: BackgroundKind; label: string; previewClass: string }> = [
  { id: 'white', label: 'White', previewClass: 'bg-white border-slate-300' },
  { id: 'black', label: 'Black', previewClass: 'bg-slate-900 border-slate-700' },
  {
    id: 'dot-grid',
    label: 'Dot Grid',
    previewClass:
      'bg-white border-slate-300 bg-[radial-gradient(#94a3b8_1.2px,transparent_1.2px)] [background-size:10px_10px]',
  },
  {
    id: 'line-page',
    label: 'Line Page',
    previewClass:
      'bg-white border-slate-300 bg-[repeating-linear-gradient(to_bottom,transparent,transparent_9px,#bfdbfe_10px)]',
  },
];

export const BgColorModal: React.FC<BgModalProps> = ({
  open,
  currentBg,
  onSelectBg,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <section
        role="dialog"
        aria-label="Background Color"
        onClick={(e) => e.stopPropagation()}
        onPointerDown={(e) => e.stopPropagation()}
        className="glass-panel w-full max-w-sm rounded-3xl p-5"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">Page Background</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Background Picker"
            className="glass-orb flex h-8 w-8 items-center justify-center rounded-full text-slate-700"
          >
            <X className="relative z-10 h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {BG_OPTIONS.map((opt) => {
            const active = currentBg === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  onSelectBg(opt.id);
                  onClose();
                }}
                aria-pressed={active}
                className={`flex flex-col items-start gap-2 rounded-xl border p-2.5 text-left transition-all ${
                  active
                    ? 'border-blue-600 ring-2 ring-blue-500/20'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className={`h-14 w-full rounded-lg border ${opt.previewClass}`} />
                <span className="text-xs font-semibold text-slate-800">{opt.label}</span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};

/* =========================================================
 * Insert / Edit Text Modal
 * ========================================================= */
interface TextModalProps {
  open: boolean;
  initialText?: string;
  initialFontSize?: number;
  initialColor?: string;
  isEditing?: boolean;
  onSubmit: (text: string, fontSize: number, color: string) => void;
  onClose: () => void;
}

export const TextInsertModal: React.FC<TextModalProps> = ({
  open,
  initialText = '',
  initialFontSize = 24,
  initialColor = '#111827',
  isEditing = false,
  onSubmit,
  onClose,
}) => {
  const [text, setText] = useState(initialText);
  const [fontSize, setFontSize] = useState(initialFontSize);
  const [color, setColor] = useState(initialColor);

  React.useEffect(() => {
    if (open) {
      setText(initialText);
      setFontSize(initialFontSize);
      setColor(initialColor);
    }
  }, [open, initialText, initialFontSize, initialColor]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <section
        role="dialog"
        aria-label={isEditing ? 'Edit Text' : 'Insert Text'}
        onClick={(e) => e.stopPropagation()}
        onPointerDown={(e) => e.stopPropagation()}
        className="glass-panel w-full max-w-md rounded-3xl p-5"
      >
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">
            {isEditing ? 'Edit Text' : 'Insert Text'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Text Modal"
            className="glass-orb flex h-8 w-8 items-center justify-center rounded-full text-slate-700"
          >
            <X className="relative z-10 h-4 w-4" />
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (text.trim()) {
              onSubmit(text.trim(), fontSize, color);
              onClose();
            }
          }}
          className="space-y-4"
        >
          <div>
            <label htmlFor="board-text-input" className="mb-1 block text-xs font-medium text-slate-700">
              Text Content
            </label>
            <textarea
              id="board-text-input"
              rows={3}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Write a formula, heading, or note..."
              autoFocus
              className="w-full rounded-xl border border-slate-300/90 bg-white/80 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <WaveRulerSlider
            id="text-font-size"
            label="Font Size"
            min={14}
            max={64}
            step={1}
            value={fontSize}
            formatValue={(v) => `${v}px`}
            onChange={(v) => setFontSize(v)}
          />

          <div>
            <span className="mb-1.5 block text-xs font-medium text-slate-700">Text Color</span>
            <div className="flex flex-wrap gap-2">
              {PEN_COLORS.map((c) => (
                <button
                  key={c.hex}
                  type="button"
                  onClick={() => setColor(c.hex)}
                  aria-label={`Text color ${c.name}`}
                  className={`h-7 w-7 rounded-full border ${
                    color === c.hex ? 'ring-2 ring-blue-500 ring-offset-2' : 'border-slate-300'
                  }`}
                  style={{ backgroundColor: c.hex }}
                />
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!text.trim()}
              className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-40"
            >
              {isEditing ? 'Update Text' : 'Place on Board'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
};

/* =========================================================
 * Emoji Picker Modal
 * ========================================================= */
const TEACHING_EMOJIS = [
  '😀', '😊', '🤔', '👏', '👍', '🙌',
  '⭐', '🌟', '✅', '❌', '❗', '❓',
  '📌', '📍', '📝', '📚', '📐', '📏',
  '📊', '📈', '📉', '🧮', '🔬', '🔭',
  '💡', '🎯', '🏆', '🎓', '🌸', '🔥',
];

interface EmojiModalProps {
  open: boolean;
  onSelectEmoji: (emoji: string) => void;
  onClose: () => void;
}

export const EmojiPickerModal: React.FC<EmojiModalProps> = ({
  open,
  onSelectEmoji,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <section
        role="dialog"
        aria-label="Emoji Picker"
        onClick={(e) => e.stopPropagation()}
        onPointerDown={(e) => e.stopPropagation()}
        className="glass-panel w-full max-w-sm rounded-3xl p-5"
      >
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">Insert Emoji</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Emoji Picker"
            className="glass-orb flex h-8 w-8 items-center justify-center rounded-full text-slate-700"
          >
            <X className="relative z-10 h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-6 gap-2">
          {TEACHING_EMOJIS.map((em) => (
            <button
              key={em}
              type="button"
              onClick={() => {
                onSelectEmoji(em);
                onClose();
              }}
              aria-label={`Insert emoji ${em}`}
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-white text-2xl shadow-sm transition-transform hover:scale-105 hover:bg-slate-50 active:scale-95"
            >
              {em}
            </button>
          ))}
        </div>
      </section>
    </div>
  );
};

/* =========================================================
 * Install / Download App (PWA) Instruction Modal
 * ========================================================= */
interface DownloadModalProps {
  open: boolean;
  isInstallable: boolean;
  isInstalled: boolean;
  isIOS: boolean;
  isInIframe: boolean;
  onTriggerInstall: () => Promise<void>;
  onClose: () => void;
}

const INSTALL_STEPS: ReadonlyArray<{
  step: number;
  titleEn: string;
  titleBn: string;
  descEn: string;
  descBn: string;
}> = [
  {
    step: 1,
    titleEn: 'Open in Your Browser',
    titleBn: 'ব্রাউজারে খোলা রাখুন',
    descEn:
      'Keep the app open in your current browser (Chrome, Edge, Samsung Internet, or Safari).',
    descBn: 'Chrome, Edge, Samsung Internet বা Safari ব্রাউজারে অ্যাপটি খোলা রাখুন।',
  },
  {
    step: 2,
    titleEn: 'Open Menu / Three Dots (⋮ or •••)',
    titleBn: 'মেনু / থ্রি-ডট আইকনে ট্যাপ করুন',
    descEn:
      'Tap the browser’s Three Dots (⋮ or •••) menu button, or the Share icon on iPad/iPhone Safari.',
    descBn:
      'ব্রাউজারের উপরে/নিচে থাকা থ্রি-ডট (⋮ বা •••) মেনু অথবা Safari-তে Share আইকনে ট্যাপ করুন।',
  },
  {
    step: 3,
    titleEn: 'Add to Home Screen / Install App',
    titleBn: 'Add to Home screen বা Install app বেছে নিন',
    descEn:
      'Select "Add to Home screen" or "Install app" from the browser menu.',
    descBn: 'মেনু থেকে "Add to Home screen" অথবা "Install app" অপশনটি বেছে নিন।',
  },
  {
    step: 4,
    titleEn: 'Confirm Install',
    titleBn: 'ইনস্টল নিশ্চিত করুন',
    descEn:
      'Tap "Install" or "Add" to save the app icon on your device for offline teaching.',
    descBn:
      'অফলাইনে ব্যবহারের জন্য ডিভাইস বা হোম স্ক্রিনে অ্যাপ আইকন যোগ করতে "Install" / "Add" ট্যাপ করুন।',
  },
];

export const DownloadAppModal: React.FC<DownloadModalProps> = ({
  open,
  isInstallable,
  isInstalled,
  isIOS,
  isInIframe,
  onTriggerInstall,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-3.5 backdrop-blur-[2px] sm:p-5"
      onClick={onClose}
      role="presentation"
    >
      <section
        role="dialog"
        aria-label="Install App for Offline Use"
        data-testid="pwa-install-modal"
        onClick={(e) => e.stopPropagation()}
        onPointerDown={(e) => e.stopPropagation()}
        className="glass-panel flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-3xl"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-900/10 px-5 py-4">
          <div className="flex items-center gap-3">
            <img
              src="./pwa-192x192.png"
              alt="Smart Board App Icon"
              className="h-11 w-11 shrink-0 rounded-2xl border border-white/80 shadow-sm"
            />
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Install App for Offline Use
              </h2>
              <p className="text-xs font-medium text-slate-600">
                অফলাইনে ব্যবহারের জন্য অ্যাপ ইনস্টল নির্দেশিকা ·{' '}
                <span className="font-mono-num font-semibold text-slate-800">
                  {APP_DOWNLOAD_CONFIG.version}
                </span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Install Instructions"
            className="glass-orb flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-slate-700"
          >
            <X className="relative z-10 h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
          {isInstalled && (
            <div className="flex items-center gap-2.5 rounded-2xl border border-emerald-200/90 bg-emerald-50/85 px-3.5 py-2.5 text-xs font-semibold text-emerald-900">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              <span>
                Installed on your device! Offline board caching is active.
              </span>
            </div>
          )}

          {isInstallable && !isInstalled && (
            <div className="rounded-2xl border border-blue-300/80 bg-blue-50/80 p-3.5 shadow-[inset_0_1px_2px_rgba(255,255,255,0.9)]">
              <p className="mb-2.5 text-xs font-medium leading-relaxed text-blue-950">
                One-tap native install is ready in your browser (সরাসরি এক ট্যাপে ইনস্টল করুন):
              </p>
              <button
                type="button"
                onClick={() => {
                  void onTriggerInstall();
                }}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white shadow-md shadow-blue-600/25 transition-all hover:bg-blue-700 active:scale-[0.98]"
              >
                <Download className="h-4 w-4" />
                <span>Install Now</span>
              </button>
            </div>
          )}

          {/* 4-Step Bilingual Instructions */}
          <div className="space-y-2.5">
            {INSTALL_STEPS.map((item) => {
              const highlightSafari = isIOS && item.step === 2;
              return (
                <div
                  key={item.step}
                  className={`flex items-start gap-3 rounded-2xl border border-white/85 bg-white/70 p-3 shadow-[0_4px_12px_rgba(15,23,42,0.05),inset_0_1px_1px_rgba(255,255,255,0.95)] ${
                    highlightSafari ? 'ring-2 ring-blue-500/35' : ''
                  }`}
                >
                  <span className="liquid-lens font-mono-num flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-extrabold text-blue-700">
                    <span className="relative z-10">{item.step}</span>
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                      <h3 className="text-xs font-bold text-slate-900">
                        Step {item.step}: {item.titleEn}
                      </h3>
                      <span className="text-[11px] font-semibold text-blue-700">
                        {item.titleBn}
                      </span>
                    </div>
                    <p className="mt-1 text-[11.5px] leading-relaxed text-slate-700">
                      {item.descEn}
                    </p>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-slate-600">
                      {item.descBn}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Browser quick visual hint */}
          <div className="flex items-start gap-2 rounded-2xl border border-white/80 bg-white/60 px-3 py-2 text-[11px] leading-snug text-slate-600">
            {isInIframe ? (
              <Globe className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-600" />
            ) : isIOS ? (
              <Share className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-600" />
            ) : (
              <MoreVertical className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-600" />
            )}
            <span>
              {isInIframe
                ? 'Embedded preview tip: Open the standalone HTTPS app URL in your browser tab so the browser’s ⋮ / Share install option appears.'
                : 'Offline board storage, slides, pen settings, and icons are cached automatically for teaching without internet.'}
            </span>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-slate-900/10 px-5 py-3.5">
          <span className="flex items-center gap-1.5 text-[11px] font-medium text-slate-600">
            <Smartphone className="h-3.5 w-3.5 text-blue-600" />
            <span>Works on Android, iPad, iPhone &amp; Desktop</span>
          </span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full bg-slate-900 px-5 py-2 text-xs font-bold text-white shadow-sm transition-colors hover:bg-slate-800 active:scale-95"
          >
            Got It / Close
          </button>
        </div>
      </section>
    </div>
  );
};
