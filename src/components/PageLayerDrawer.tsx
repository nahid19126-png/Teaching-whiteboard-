import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  FileUp,
  Layers,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type { BoardPage } from '../types/board';
import { renderPageThumbnailDataUrl } from '../utils/boardRenderer';
import type { SlideLimits } from '../utils/deviceConfig';

export interface ActiveDeckBatchInfo {
  deckId: string;
  deckTitle: string;
  batchIndex: number;
  totalBatches: number;
  startIndex: number;
  endIndex: number;
  totalSlides: number;
}

interface PageLayerDrawerProps {
  open: boolean;
  pages: BoardPage[];
  activePageId: string;
  slideLimits: SlideLimits;
  activeBatchInfo: ActiveDeckBatchInfo | null;
  importingSlides?: boolean;
  onSelectPage: (pageId: string) => void;
  onNewPage: () => void;
  onDuplicatePage: (pageId: string) => void;
  onDeletePage: (pageId: string) => void;
  onRenamePage: (pageId: string, newName: string) => void;
  onImportPresentationFile: (file: File) => void;
  onSwitchBatch: (batchIndex: number) => void;
  onClose: () => void;
}

export const PageLayerDrawer: React.FC<PageLayerDrawerProps> = ({
  open,
  pages,
  activePageId,
  slideLimits,
  activeBatchInfo,
  importingSlides = false,
  onSelectPage,
  onNewPage,
  onDuplicatePage,
  onDeletePage,
  onRenamePage,
  onImportPresentationFile,
  onSwitchBatch,
  onClose,
}) => {
  const [editingPageId, setEditingPageId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');
  const deckFileInputRef = useRef<HTMLInputElement | null>(null);

  // Generate thumbnail previews only for materialized pages when drawer is open
  const thumbnails = useMemo(() => {
    if (!open) return new Map<string, string>();
    const map = new Map<string, string>();
    for (const p of pages) {
      if (p.slideBatchMeta && !p.slideBatchMeta.isMaterialized) {
        continue;
      }
      map.set(p.id, renderPageThumbnailDataUrl(p, 168, 108));
    }
    return map;
  }, [open, pages]);

  const startRename = (page: BoardPage) => {
    setEditingPageId(page.id);
    setDraftName(page.name);
  };

  const commitRename = (pageId: string) => {
    const trimmed = draftName.trim();
    if (trimmed) {
      onRenamePage(pageId, trimmed);
    }
    setEditingPageId(null);
  };

  const handleDeckFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) {
      onImportPresentationFile(file);
    }
  };

  return (
    <aside
      aria-label="Pages and Layers"
      aria-hidden={!open}
      onPointerDown={(e) => e.stopPropagation()}
      className={`glass-panel fixed top-0 bottom-0 left-0 z-40 flex w-64 flex-col border-r border-white/80 transition-all duration-220 ${
        open
          ? 'translate-x-0 opacity-100 ease-out'
          : 'pointer-events-none -translate-x-full opacity-0 ease-in'
      }`}
    >
      {/* Hidden Input for PDF / PPTX Slide Import */}
      <input
        ref={deckFileInputRef}
        type="file"
        accept=".pdf,.pptx,application/pdf,application/vnd.openxmlformats-officedocument.presentationml.presentation"
        className="hidden"
        onChange={handleDeckFileChange}
      />

      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-900/10 px-3.5 py-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Pages &amp; Slides</h2>
          <p
            data-testid="drawer-slide-limit"
            className="text-[11px] font-medium text-slate-600"
          >
            {pages.length} {pages.length === 1 ? 'page' : 'pages'} · Max{' '}
            {slideLimits.maxSlides}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Pages Panel"
          className="glass-orb flex h-8 w-8 items-center justify-center rounded-full text-slate-700"
        >
          <X className="relative z-10 h-4 w-4" />
        </button>
      </div>

      {/* Safe Batch Window Controls (shown when an imported presentation spans batches or exceeds batch size) */}
      {activeBatchInfo && (
        <div
          data-testid="batch-window-bar"
          className="border-b border-slate-900/10 bg-blue-50/70 px-3 py-2"
        >
          <div className="flex items-center justify-between text-[11px] font-bold text-blue-900">
            <span className="flex items-center gap-1 truncate">
              <Layers className="h-3.5 w-3.5 shrink-0 text-blue-700" />
              <span>
                Batch {activeBatchInfo.batchIndex + 1} of{' '}
                {activeBatchInfo.totalBatches}
              </span>
            </span>
            <span className="font-mono-num text-[10px] font-semibold text-blue-700">
              Slides {activeBatchInfo.startIndex + 1}–{activeBatchInfo.endIndex}/
              {activeBatchInfo.totalSlides}
            </span>
          </div>

          {activeBatchInfo.totalBatches > 1 && (
            <div className="mt-1.5 flex items-center gap-1.5">
              <button
                type="button"
                disabled={activeBatchInfo.batchIndex <= 0 || importingSlides}
                onClick={() => onSwitchBatch(activeBatchInfo.batchIndex - 1)}
                className="glass-orb flex flex-1 items-center justify-center gap-1 rounded-xl py-1 text-[11px] font-semibold text-slate-800 disabled:opacity-40"
              >
                <ChevronLeft className="relative z-10 h-3.5 w-3.5" />
                <span className="relative z-10">Prev Batch</span>
              </button>
              <button
                type="button"
                disabled={
                  activeBatchInfo.batchIndex >=
                    activeBatchInfo.totalBatches - 1 || importingSlides
                }
                onClick={() => onSwitchBatch(activeBatchInfo.batchIndex + 1)}
                className="flex flex-1 items-center justify-center gap-1 rounded-xl bg-blue-600 py-1 text-[11px] font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-40"
              >
                <span>Load Next Batch</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Page Thumbnails List */}
      <div className="flex-1 space-y-3 overflow-y-auto px-3 py-3">
        {pages.map((page, index) => {
          const isActive = page.id === activePageId;
          const isOffBatchPlaceholder = Boolean(
            page.slideBatchMeta && !page.slideBatchMeta.isMaterialized
          );
          const thumbSrc = thumbnails.get(page.id);
          const isEditing = editingPageId === page.id;

          return (
            <div
              key={page.id}
              data-testid={`page-card-${index + 1}`}
              data-materialized={isOffBatchPlaceholder ? 'false' : 'true'}
              className={`rounded-2xl border p-2 backdrop-blur-md transition-all duration-150 ${
                isActive
                  ? 'border-blue-400/80 bg-blue-50/75 shadow-[0_6px_18px_rgba(37,99,235,0.14),inset_0_1px_2px_rgba(255,255,255,0.9)] ring-2 ring-blue-500/20'
                  : isOffBatchPlaceholder
                  ? 'border-dashed border-slate-300/90 bg-white/45 hover:bg-white/75'
                  : 'border-white/80 bg-white/65 shadow-[0_4px_12px_rgba(15,23,42,0.06),inset_0_1px_1px_rgba(255,255,255,0.9)] hover:bg-white/85'
              }`}
            >
              {/* Thumbnail or Lightweight Off-Batch Placeholder Button */}
              <button
                type="button"
                onClick={() => onSelectPage(page.id)}
                aria-label={`Switch to ${page.name}`}
                aria-current={isActive ? 'page' : undefined}
                className="relative block w-full overflow-hidden rounded-lg border border-slate-200 bg-white focus-visible:outline-2 focus-visible:outline-blue-600"
              >
                {isOffBatchPlaceholder ? (
                  <div className="flex h-20 w-full flex-col items-center justify-center bg-slate-50/90 px-2 text-center">
                    <span className="rounded-full bg-slate-200/80 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                      Off-Batch · Tap to load
                    </span>
                    {page.slideBatchMeta?.previewText && (
                      <span className="mt-1 line-clamp-1 text-[10px] text-slate-500">
                        {page.slideBatchMeta.previewText}
                      </span>
                    )}
                  </div>
                ) : thumbSrc ? (
                  <img
                    src={thumbSrc}
                    alt={`Preview of ${page.name}`}
                    className="h-24 w-full object-cover"
                  />
                ) : (
                  <div className="h-24 w-full bg-slate-50" />
                )}
                <span className="font-mono-num absolute top-1.5 left-1.5 rounded bg-slate-900/75 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                  {index + 1}
                </span>
                {page.strokes.length > 0 && isOffBatchPlaceholder && (
                  <span className="absolute top-1.5 right-1.5 rounded bg-blue-600 px-1.5 py-0.5 text-[9px] font-semibold text-white">
                    Notes kept
                  </span>
                )}
              </button>

              {/* Page Title + Actions */}
              <div className="mt-2 flex items-center justify-between gap-1">
                {isEditing ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      commitRename(page.id);
                    }}
                    className="flex flex-1 items-center gap-1"
                  >
                    <input
                      type="text"
                      value={draftName}
                      onChange={(e) => setDraftName(e.target.value)}
                      autoFocus
                      aria-label={`Rename ${page.name}`}
                      onBlur={() => commitRename(page.id)}
                      className="min-w-0 flex-1 rounded border border-blue-400 bg-white px-1.5 py-0.5 text-xs text-slate-900 focus:outline-none"
                    />
                    <button
                      type="submit"
                      aria-label="Save page name"
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-blue-600 text-white"
                    >
                      <Check className="h-3.5 w-3.5" />
                    </button>
                  </form>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => onSelectPage(page.id)}
                      onDoubleClick={() => startRename(page)}
                      className="min-w-0 flex-1 truncate text-left text-xs font-medium text-slate-800"
                      title={page.name}
                    >
                      {page.name}
                    </button>
                    <div className="flex shrink-0 items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => startRename(page)}
                        aria-label={`Rename ${page.name}`}
                        title="Rename Page"
                        className="flex h-7 w-7 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDuplicatePage(page.id)}
                        aria-label={`Duplicate ${page.name}`}
                        title="Duplicate Page"
                        className="flex h-7 w-7 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                      {pages.length > 1 && (
                        <button
                          type="button"
                          onClick={() => onDeletePage(page.id)}
                          aria-label={`Delete ${page.name}`}
                          title="Delete Page"
                          className="flex h-7 w-7 items-center justify-center rounded-full text-slate-500 hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Footer: Import PDF/PPTX & New Page */}
      <div className="space-y-2 border-t border-slate-900/10 p-3">
        <button
          type="button"
          disabled={importingSlides}
          onClick={() => deckFileInputRef.current?.click()}
          className="glass-orb flex w-full items-center justify-center gap-2 rounded-2xl py-2 text-xs font-semibold text-blue-700 disabled:opacity-50"
        >
          <FileUp className="relative z-10 h-4 w-4" />
          <span className="relative z-10">
            {importingSlides ? 'Importing Slides…' : 'Import PDF / PPTX'}
          </span>
        </button>
        <button
          type="button"
          onClick={onNewPage}
          className="glass-orb flex w-full items-center justify-center gap-2 rounded-2xl py-2.5 text-xs font-semibold text-slate-900"
        >
          <Plus className="relative z-10 h-4 w-4" />
          <span className="relative z-10">New Page</span>
        </button>
      </div>
    </aside>
  );
};
