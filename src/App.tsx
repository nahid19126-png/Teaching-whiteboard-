import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BoardCanvas } from './components/BoardCanvas';
import { BottomBar } from './components/BottomBar';
import { CustomHudEditor } from './components/CustomHudEditor';
import { EraserPanel } from './components/EraserPanel';
import { MainMenuSheet } from './components/MainMenuSheet';
import {
  PageLayerDrawer,
  type ActiveDeckBatchInfo,
} from './components/PageLayerDrawer';
import { PenPanel } from './components/PenPanel';
import { SettingsModal } from './components/SettingsModal';
import {
  BgColorModal,
  DownloadAppModal,
  EmojiPickerModal,
  ExportModal,
  TextInsertModal,
} from './components/SubModals';
import {
  ChartTemplateBuilderModal,
  SavedChartTemplatesModal,
} from './components/ChartTemplateModals';
import { TopBar } from './components/TopBar';
import { WelcomeLandingOverlay } from './components/WelcomeLandingOverlay';
import { ZoomPopover } from './components/ZoomPopover';
import type {
  ActiveTool,
  BackgroundKind,
  BoardObject,
  BoardPage,
  EraserSettings,
  FutureFeatureHooks,
  GraphKind,
  LineKind,
  PenSettings,
  SelectionState,
  ShapeKind,
  ViewportTransform,
} from './types/board';
import {
  exportBoardAsProjectJson,
  exportPageAsJPG,
  exportPageAsPNG,
  exportPagesAsPDF,
  exportPagesAsPPTX,
  loadBoardFromStorage,
  parseBoardProjectJson,
  saveBoardToStorage,
  shareBoardPage,
} from './utils/exportUtils';
import {
  loadChartTemplates,
  saveChartTemplates,
  templateToGraphObject,
  type CustomChartTemplate,
} from './utils/chartTemplates';
import {
  getSelectionFrame,
  rotateObject,
  rotateStroke,
  screenToWorld,
  translateObject,
  translateStroke,
  zoomAtPoint,
} from './utils/geometry';
import {
  clampHudScale,
  createHudLayoutFromPreset,
  getDefaultHudLayout,
  loadHudLayout,
  resolveAnchoredPopoverPosition,
  resolveHudItemScreenRect,
  saveHudLayout,
  scaleAllHudItems,
  type HudItemId,
  type HudItemLayout,
  type HudLayoutState,
  type HudPresetId,
} from './utils/hudPresets';
import {
  computeBatchRange,
  computeSlideLimits,
  getBatchForSlideIndex,
  loadDeviceConfig,
  saveDeviceConfig,
  type DeviceConfig,
} from './utils/deviceConfig';
import {
  applySlideBatchWindow,
  buildDeckPlaceholderPages,
  parsePresentationFile,
  type ParsedSlideDeck,
} from './utils/slideImporter';
import {
  loadHideIntroOnStartup,
  saveHideIntroOnStartup,
} from './utils/introStorage';
import { useOnlineStatus, usePWAInstall } from './utils/pwa';
import { measureTextBox } from './utils/textMetrics';

const PINCH_SENSITIVITY_STORAGE_KEY = 'smart_teaching_board_pinch_sensitivity_v1';

function loadInitialPinchSensitivity(): number {
  try {
    const raw = window.localStorage.getItem(PINCH_SENSITIVITY_STORAGE_KEY);
    if (!raw) return 1;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) return 1;
    return Math.max(0.5, Math.min(2.5, Math.round(parsed * 10) / 10));
  } catch {
    return 1;
  }
}

let idSeq = 1;
function createId(): string {
  idSeq += 1;
  return `id_${Date.now().toString(36)}_${idSeq}`;
}

function createEmptyPage(name = 'Page 1'): BoardPage {
  return {
    id: createId(),
    name,
    background: 'white',
    objects: [],
    strokes: [],
  };
}

interface HistoryStacks {
  past: BoardPage[];
  future: BoardPage[];
}

export default function App() {
  // Initialize from in-app storage if previously saved
  const initialData = useMemo(() => {
    const saved = loadBoardFromStorage();
    if (saved && saved.pages.length > 0) {
      const validActive = saved.pages.some((p) => p.id === saved.activePageId)
        ? saved.activePageId
        : saved.pages[0].id;
      return { pages: saved.pages, activePageId: validActive };
    }
    const first = createEmptyPage('Page 1');
    return { pages: [first], activePageId: first.id };
  }, []);

  const [pages, setPages] = useState<BoardPage[]>(initialData.pages);
  const [activePageId, setActivePageId] = useState<string>(initialData.activePageId);

  // Per-page Undo / Redo history
  const [historyByPage, setHistoryByPage] = useState<Record<string, HistoryStacks>>({});
  // Snapshot used before live drag/resize commits so Undo restores pre-drag state cleanly
  const dragBaselineRef = useRef<BoardPage | null>(null);

  // Viewport transform (Hands-Free two-finger pinch/pan + Zoom button controls)
  const [view, setView] = useState<ViewportTransform>({ panX: 0, panY: 0, zoom: 1 });
  const [pinchSensitivity, setPinchSensitivity] = useState<number>(() =>
    loadInitialPinchSensitivity()
  );

  const handleSensitivityChange = useCallback((nextVal: number) => {
    const clamped = Math.max(0.5, Math.min(2.5, Math.round(nextVal * 10) / 10));
    setPinchSensitivity(clamped);
    try {
      window.localStorage.setItem(PINCH_SENSITIVITY_STORAGE_KEY, String(clamped));
    } catch {
      // Ignore storage quota / restricted access errors
    }
  }, []);

  // Active tool & persistent pen/eraser settings (never reset during Hands-Free gestures!)
  const [activeTool, setActiveTool] = useState<ActiveTool>('pen');
  const [activeLineKind, setActiveLineKind] = useState<LineKind>('arrow');
  const [activeShapeKind, setActiveShapeKind] = useState<ShapeKind>('rectangle');
  const [penSettings, setPenSettings] = useState<PenSettings>({
    penType: 'pen',
    color: '#111827',
    size: 4,
    opacity: 1,
  });
  const [eraserSettings, setEraserSettings] = useState<EraserSettings>({
    mode: 'normal',
    size: 26,
  });

  // UI Panels & Modals
  const [uiHidden, setUiHidden] = useState(false);
  const [layerPanelOpen, setLayerPanelOpen] = useState(false);
  const [zoomPanelOpen, setZoomPanelOpen] = useState(false);
  const [penPanelOpen, setPenPanelOpen] = useState(false);
  const [eraserPanelOpen, setEraserPanelOpen] = useState(false);
  const [mainMenuOpen, setMainMenuOpen] = useState(false);

  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [bgModalOpen, setBgModalOpen] = useState(false);
  const [textModalOpen, setTextModalOpen] = useState(false);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [emojiModalOpen, setEmojiModalOpen] = useState(false);
  const [downloadModalOpen, setDownloadModalOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [hideIntroOnStartup, setHideIntroOnStartup] = useState<boolean>(() =>
    loadHideIntroOnStartup()
  );
  const [introOpen, setIntroOpen] = useState<boolean>(
    () => !loadHideIntroOnStartup()
  );

  // Device Configuration & Safe Slide Batch Limits
  const [deviceConfig, setDeviceConfig] = useState<DeviceConfig>(() =>
    loadDeviceConfig()
  );
  const slideLimits = useMemo(
    () => computeSlideLimits(deviceConfig),
    [deviceConfig]
  );
  const [importingSlides, setImportingSlides] = useState(false);
  const slideDeckRegistryRef = useRef<Map<string, ParsedSlideDeck>>(new Map());

  // Saved Custom Chart Templates library & builder
  const [chartTemplates, setChartTemplates] = useState<CustomChartTemplate[]>(() =>
    loadChartTemplates()
  );
  const [templateLibraryOpen, setTemplateLibraryOpen] = useState(false);
  const [templateBuilderOpen, setTemplateBuilderOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<CustomChartTemplate | null>(null);

  // PWA Install Prompt & Offline Connectivity
  const {
    isInstallable: pwaInstallable,
    isInstalled: pwaInstalled,
    isIOS: pwaIsIOS,
    isInIframe: pwaInIframe,
    promptInstall,
  } = usePWAInstall();
  const isOnline = useOnlineStatus();

  // Custom HUD Layout & Device Presets
  const [viewport, setViewport] = useState(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 1440,
    height: typeof window !== 'undefined' ? window.innerHeight : 900,
  }));
  const [savedHudLayout, setSavedHudLayout] = useState<HudLayoutState>(() =>
    loadHudLayout()
  );
  const [draftHudLayout, setDraftHudLayout] = useState<HudLayoutState>(savedHudLayout);
  const [hudEditing, setHudEditing] = useState(false);
  const [selectedHudItem, setSelectedHudItem] = useState<HudItemId>('penEraser');

  const activeHudLayout = hudEditing ? draftHudLayout : savedHudLayout;

  useEffect(() => {
    const onResize = () => {
      setViewport({
        width: window.innerWidth,
        height: window.innerHeight,
      });
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const [selection, setSelection] = useState<SelectionState>({
    objectIds: [],
    strokeIds: [],
  });

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const introDeckInputRef = useRef<HTMLInputElement | null>(null);
  const projectFileInputRef = useRef<HTMLInputElement | null>(null);
  const pagesRef = useRef<BoardPage[]>(pages);
  pagesRef.current = pages;

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      for (const deck of slideDeckRegistryRef.current.values()) {
        deck.destroy?.();
      }
      slideDeckRegistryRef.current.clear();
    };
  }, []);

  // Clean extensible architecture hooks for future tools
  const [futureHooks] = useState<FutureFeatureHooks>({
    rulerGuideEnabled: false,
    drawingLocked: false,
    customColors: [],
    stickerPalette: [
      { id: 'check', label: 'Checkmark', symbol: '✅' },
      { id: 'cross', label: 'Cross', symbol: '❌' },
      { id: 'flower', label: 'Flower', symbol: '🌸' },
    ],
  });

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 2200);
  }, []);

  const activePage = useMemo(
    () => pages.find((p) => p.id === activePageId) ?? pages[0],
    [pages, activePageId]
  );

  const currentHistory = historyByPage[activePage.id] ?? { past: [], future: [] };

  const activeBatchInfo = useMemo<ActiveDeckBatchInfo | null>(() => {
    const deckMeta =
      activePage.slideBatchMeta ??
      pages.find((p) => p.slideBatchMeta)?.slideBatchMeta;
    if (!deckMeta) return null;

    const batchIdx = getBatchForSlideIndex(
      deckMeta.slideIndex,
      slideLimits.activeBatchSize
    );
    const range = computeBatchRange(
      deckMeta.totalSlides,
      batchIdx,
      slideLimits.activeBatchSize
    );
    return {
      deckId: deckMeta.deckId,
      deckTitle: deckMeta.deckTitle,
      batchIndex: range.batchIndex,
      totalBatches: range.totalBatches,
      startIndex: range.startIndex,
      endIndex: range.endIndex,
      totalSlides: deckMeta.totalSlides,
    };
  }, [activePage.slideBatchMeta, pages, slideLimits.activeBatchSize]);

  const dismissOverlays = useCallback(() => {
    setLayerPanelOpen(false);
    setZoomPanelOpen(false);
    setPenPanelOpen(false);
    setEraserPanelOpen(false);
    setMainMenuOpen(false);
  }, []);

  const handleOpenCustomHud = useCallback(() => {
    dismissOverlays();
    setUiHidden(false);
    setDraftHudLayout(savedHudLayout);
    setHudEditing(true);
  }, [dismissOverlays, savedHudLayout]);

  const handleApplyHudPreset = useCallback((presetId: HudPresetId) => {
    setDraftHudLayout(createHudLayoutFromPreset(presetId));
  }, []);

  const handleMoveHudItem = useCallback((itemId: HudItemId, next: HudItemLayout) => {
    setDraftHudLayout((prev) => ({
      ...prev,
      presetId: 'custom',
      items: {
        ...prev.items,
        [itemId]: next,
      },
    }));
  }, []);

  const handleScaleHudItem = useCallback((itemId: HudItemId, nextScale: number) => {
    setDraftHudLayout((prev) => ({
      ...prev,
      presetId: 'custom',
      items: {
        ...prev.items,
        [itemId]: {
          ...prev.items[itemId],
          scale: clampHudScale(nextScale),
        },
      },
    }));
  }, []);

  const handleScaleAllHudItems = useCallback((nextScale: number) => {
    setDraftHudLayout((prev) => scaleAllHudItems(prev, nextScale));
  }, []);

  const handleResetDefaultHud = useCallback(() => {
    setDraftHudLayout(getDefaultHudLayout());
  }, []);

  const handleCancelHudEdit = useCallback(() => {
    setHudEditing(false);
    setDraftHudLayout(savedHudLayout);
  }, [savedHudLayout]);

  const handleSaveAndExitHud = useCallback(() => {
    setSavedHudLayout(draftHudLayout);
    saveHudLayout(draftHudLayout);
    setHudEditing(false);
    showToast('Saved Custom HUD layout');
  }, [draftHudLayout, showToast]);

  const handleTriggerPwaInstall = useCallback(async () => {
    const outcome = await promptInstall();
    if (outcome === 'accepted') {
      setDownloadModalOpen(false);
      showToast('App installed! Ready for offline use.');
      return;
    }
    if (outcome === 'unavailable') {
      setDownloadModalOpen(true);
    }
  }, [promptInstall, showToast]);

  const penPanelAnchor = useMemo(() => {
    const triggerRect = resolveHudItemScreenRect(
      'penEraser',
      activeHudLayout.items.penEraser,
      viewport.width,
      viewport.height,
      12
    );
    return resolveAnchoredPopoverPosition(
      triggerRect,
      Math.min(476, viewport.width * 0.95),
      408,
      viewport.width,
      viewport.height,
      14,
      12
    );
  }, [activeHudLayout.items.penEraser, viewport.height, viewport.width]);

  const eraserPanelAnchor = useMemo(() => {
    const triggerRect = resolveHudItemScreenRect(
      'penEraser',
      activeHudLayout.items.penEraser,
      viewport.width,
      viewport.height,
      12
    );
    return resolveAnchoredPopoverPosition(
      triggerRect,
      Math.min(324, viewport.width * 0.92),
      310,
      viewport.width,
      viewport.height,
      14,
      12
    );
  }, [activeHudLayout.items.penEraser, viewport.height, viewport.width]);

  const zoomPanelAnchor = useMemo(() => {
    const triggerRect = resolveHudItemScreenRect(
      'zoom',
      activeHudLayout.items.zoom,
      viewport.width,
      viewport.height,
      12
    );
    return resolveAnchoredPopoverPosition(
      triggerRect,
      288,
      324,
      viewport.width,
      viewport.height,
      14,
      12
    );
  }, [activeHudLayout.items.zoom, viewport.height, viewport.width]);

  const hasOpenOverlay =
    layerPanelOpen || zoomPanelOpen || penPanelOpen || eraserPanelOpen || mainMenuOpen;

  const commitPageMutation = useCallback(
    (updater: (prev: BoardPage) => BoardPage, recordHistory = true) => {
      setPages((prevPages) => {
        const idx = prevPages.findIndex((p) => p.id === activePageId);
        if (idx === -1) return prevPages;
        const current = prevPages[idx];
        const nextPage = updater(current);

        if (recordHistory) {
          const baseline = dragBaselineRef.current ?? current;
          dragBaselineRef.current = null;
          setHistoryByPage((prevHist) => {
            const stack = prevHist[current.id] ?? { past: [], future: [] };
            return {
              ...prevHist,
              [current.id]: {
                past: [...stack.past.slice(-49), baseline],
                future: [],
              },
            };
          });
        } else if (!dragBaselineRef.current) {
          dragBaselineRef.current = current;
        }

        const copy = [...prevPages];
        copy[idx] = nextPage;
        return copy;
      });
    },
    [activePageId]
  );

  const handleUndo = useCallback(() => {
    const stack = historyByPage[activePage.id];
    if (!stack || stack.past.length === 0) return;
    const previousState = stack.past[stack.past.length - 1];
    const nextPast = stack.past.slice(0, -1);

    setHistoryByPage((prev) => ({
      ...prev,
      [activePage.id]: {
        past: nextPast,
        future: [activePage, ...stack.future.slice(0, 49)],
      },
    }));
    setPages((prev) => prev.map((p) => (p.id === activePage.id ? previousState : p)));
    setSelection({ objectIds: [], strokeIds: [] });
  }, [activePage, historyByPage]);

  const handleRedo = useCallback(() => {
    const stack = historyByPage[activePage.id];
    if (!stack || stack.future.length === 0) return;
    const nextState = stack.future[0];
    const nextFuture = stack.future.slice(1);

    setHistoryByPage((prev) => ({
      ...prev,
      [activePage.id]: {
        past: [...stack.past, activePage],
        future: nextFuture,
      },
    }));
    setPages((prev) => prev.map((p) => (p.id === activePage.id ? nextState : p)));
    setSelection({ objectIds: [], strokeIds: [] });
  }, [activePage, historyByPage]);

  const handleDeleteSelected = useCallback(() => {
    if (selection.objectIds.length === 0 && selection.strokeIds.length === 0) return;
    commitPageMutation(
      (prev) => ({
        ...prev,
        objects: prev.objects.filter((o) => !selection.objectIds.includes(o.id)),
        strokes: prev.strokes.filter((s) => !selection.strokeIds.includes(s.id)),
      }),
      true
    );
    setSelection({ objectIds: [], strokeIds: [] });
  }, [commitPageMutation, selection]);

  const handleDuplicateSelected = useCallback(() => {
    if (selection.objectIds.length === 0 && selection.strokeIds.length === 0) return;
    const newObjIds: string[] = [];
    const newStrokeIds: string[] = [];

    commitPageMutation((prev) => {
      const clonedObjects = prev.objects
        .filter((o) => selection.objectIds.includes(o.id))
        .map((o) => {
          const nid = createId();
          newObjIds.push(nid);
          return { ...translateObject(o, 28, 28), id: nid };
        });
      const clonedStrokes = prev.strokes
        .filter((s) => selection.strokeIds.includes(s.id))
        .map((s) => {
          const nid = createId();
          newStrokeIds.push(nid);
          return { ...translateStroke(s, 28, 28), id: nid };
        });

      return {
        ...prev,
        objects: [...prev.objects, ...clonedObjects],
        strokes: [...prev.strokes, ...clonedStrokes],
      };
    }, true);

    setSelection({ objectIds: newObjIds, strokeIds: newStrokeIds });
  }, [commitPageMutation, selection]);

  const handleRotateSelected = useCallback(
    (deltaRad: number) => {
      if (selection.objectIds.length === 0 && selection.strokeIds.length === 0) return;
      commitPageMutation((prev) => {
        const frame = getSelectionFrame(
          prev.objects,
          prev.strokes,
          selection.objectIds,
          selection.strokeIds
        );
        if (!frame) return prev;
        return {
          ...prev,
          objects: prev.objects.map((o) =>
            selection.objectIds.includes(o.id)
              ? rotateObject(o, frame.center, deltaRad)
              : o
          ),
          strokes: prev.strokes.map((s) =>
            selection.strokeIds.includes(s.id)
              ? rotateStroke(s, frame.center, deltaRad)
              : s
          ),
        };
      }, true);
    },
    [commitPageMutation, selection]
  );

  // Keyboard shortcuts (Undo / Redo / Delete)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selection.objectIds.length > 0 || selection.strokeIds.length > 0) {
          e.preventDefault();
          handleDeleteSelected();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleDeleteSelected, handleRedo, handleUndo, selection]);

  // Helper to place new objects centered in current viewport
  const getViewportCenterWorld = useCallback(() => {
    const cx = window.innerWidth / 2;
    const cy = window.innerHeight / 2;
    return screenToWorld({ x: cx, y: cy }, view);
  }, [view]);

  const handleSelectShapeDraw = (shapeType: ShapeKind) => {
    setActiveShapeKind(shapeType);
    setActiveTool('shape-draw');
    setSelection({ objectIds: [], strokeIds: [] });
  };

  const handleInsertGraph = (graphType: GraphKind) => {
    const center = getViewportCenterWorld();
    const w = graphType === 'pie' ? 320 : 420;
    const h = graphType === 'pie' ? 320 : 300;
    const newGraph: BoardObject = {
      id: createId(),
      kind: 'graph',
      graphType,
      x: center.x - w / 2,
      y: center.y - h / 2,
      width: w,
      height: h,
      gridDensity: 24,
    };
    commitPageMutation((prev) => ({ ...prev, objects: [...prev.objects, newGraph] }), true);
    setActiveTool('select');
    setSelection({ objectIds: [newGraph.id], strokeIds: [] });
  };

  const handleInsertCustomTemplate = (tpl: CustomChartTemplate) => {
    const center = getViewportCenterWorld();
    const newGraph = templateToGraphObject(tpl, center, createId());
    commitPageMutation((prev) => ({ ...prev, objects: [...prev.objects, newGraph] }), true);
    setActiveTool('select');
    setSelection({ objectIds: [newGraph.id], strokeIds: [] });
  };

  const handleSaveCustomTemplate = (
    savedTpl: CustomChartTemplate,
    insertAfterSave: boolean
  ) => {
    setChartTemplates((prev) => {
      const exists = prev.some((t) => t.id === savedTpl.id);
      const next = exists
        ? prev.map((t) => (t.id === savedTpl.id ? savedTpl : t))
        : [savedTpl, ...prev];
      saveChartTemplates(next);
      return next;
    });
    setTemplateBuilderOpen(false);
    setEditingTemplate(null);
    if (insertAfterSave) {
      setTemplateLibraryOpen(false);
      handleInsertCustomTemplate(savedTpl);
      showToast(`Inserted "${savedTpl.name}"`);
    } else {
      setTemplateLibraryOpen(true);
      showToast(`Saved "${savedTpl.name}"`);
    }
  };

  const handleDeleteCustomTemplate = (id: string) => {
    setChartTemplates((prev) => {
      const next = prev.filter((t) => t.id !== id);
      saveChartTemplates(next);
      return next;
    });
    showToast('Deleted chart template');
  };

  const handleInsertOrUpdateText = (text: string, fontSize: number, color: string) => {
    const measured = measureTextBox(text, fontSize, 560);

    if (editingTextId) {
      commitPageMutation(
        (prev) => ({
          ...prev,
          objects: prev.objects.map((o) =>
            o.id === editingTextId && o.kind === 'text'
              ? {
                  ...o,
                  text,
                  fontSize,
                  color,
                  width: measured.width,
                  height: measured.height,
                }
              : o
          ),
        }),
        true
      );
      setEditingTextId(null);
      return;
    }

    const center = getViewportCenterWorld();
    const newText: BoardObject = {
      id: createId(),
      kind: 'text',
      text,
      fontSize,
      color,
      x: center.x - measured.width / 2,
      y: center.y - measured.height / 2,
      width: measured.width,
      height: measured.height,
    };
    commitPageMutation((prev) => ({ ...prev, objects: [...prev.objects, newText] }), true);
    setActiveTool('select');
    setSelection({ objectIds: [newText.id], strokeIds: [] });
  };

  const handleInsertEmoji = (emoji: string) => {
    const center = getViewportCenterWorld();
    const size = 84;
    const newEmoji: BoardObject = {
      id: createId(),
      kind: 'emoji',
      emoji,
      x: center.x - size / 2,
      y: center.y - size / 2,
      width: size,
      height: size,
    };
    commitPageMutation((prev) => ({ ...prev, objects: [...prev.objects, newEmoji] }), true);
    setActiveTool('select');
    setSelection({ objectIds: [newEmoji.id], strokeIds: [] });
  };

  const handleImageFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      const img = new Image();
      img.onload = () => {
        const maxDim = 360;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(60, Math.round(img.width * scale));
        const h = Math.max(60, Math.round(img.height * scale));
        const center = getViewportCenterWorld();
        const newImg: BoardObject = {
          id: createId(),
          kind: 'image',
          src: dataUrl,
          alt: file.name,
          x: center.x - w / 2,
          y: center.y - h / 2,
          width: w,
          height: h,
        };
        commitPageMutation((prev) => ({ ...prev, objects: [...prev.objects, newImg] }), true);
        setActiveTool('select');
        setSelection({ objectIds: [newImg.id], strokeIds: [] });
        setMainMenuOpen(false);
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  // Page management actions
  const handleNewPage = () => {
    const nextNum = pages.length + 1;
    const newPage = createEmptyPage(`Page ${nextNum}`);
    setPages((prev) => [...prev, newPage]);
    setActivePageId(newPage.id);
    setSelection({ objectIds: [], strokeIds: [] });
  };

  const handleDuplicatePage = (pageId: string) => {
    const source = pages.find((p) => p.id === pageId);
    if (!source) return;
    const dup: BoardPage = {
      ...source,
      id: createId(),
      name: `${source.name} (Copy)`,
      objects: source.objects.map((o) => ({ ...o, id: createId() })),
      strokes: source.strokes.map((s) => ({
        ...s,
        id: createId(),
        points: s.points.map((pt) => ({ ...pt })),
      })),
    };
    setPages((prev) => {
      const idx = prev.findIndex((p) => p.id === pageId);
      const next = [...prev];
      next.splice(idx + 1, 0, dup);
      return next;
    });
    setActivePageId(dup.id);
    setSelection({ objectIds: [], strokeIds: [] });
  };

  const handleDeletePage = (pageId: string) => {
    if (pages.length <= 1) return;
    setPages((prev) => {
      const filtered = prev.filter((p) => p.id !== pageId);
      if (activePageId === pageId && filtered.length > 0) {
        setActivePageId(filtered[0].id);
      }
      return filtered;
    });
    setSelection({ objectIds: [], strokeIds: [] });
  };

  const handleRenamePage = (pageId: string, newName: string) => {
    setPages((prev) => prev.map((p) => (p.id === pageId ? { ...p, name: newName } : p)));
  };

  const handleSaveDeviceConfig = useCallback(
    (nextConfig: DeviceConfig) => {
      setDeviceConfig(nextConfig);
      saveDeviceConfig(nextConfig);
      const nextLimits = computeSlideLimits(nextConfig);
      showToast(
        `Saved settings · Max ${nextLimits.maxSlides} slides (${nextLimits.activeBatchSize}/batch)`
      );
    },
    [showToast]
  );

  const handleImportPresentationFile = useCallback(
    async (file: File) => {
      setImportingSlides(true);
      try {
        const deckId = createId();
        const deck = await parsePresentationFile(file, slideLimits.maxSlides, deckId);
        if (deck.importedSlidesCount === 0) {
          showToast('No slides found in file.');
          return;
        }
        slideDeckRegistryRef.current.set(deckId, deck);

        const placeholders = buildDeckPlaceholderPages(deck, createId);
        const batch0 = computeBatchRange(
          deck.importedSlidesCount,
          0,
          slideLimits.activeBatchSize
        );
        const centerWorld = getViewportCenterWorld();
        const materialized = await applySlideBatchWindow(
          placeholders,
          deck,
          batch0.startIndex,
          batch0.endIndex,
          deviceConfig.memoryMode,
          createId,
          centerWorld
        );

        setPages((prev) => {
          const isSingleBlankStarter =
            prev.length === 1 &&
            prev[0].objects.length === 0 &&
            prev[0].strokes.length === 0 &&
            !prev[0].slideBatchMeta;
          return isSingleBlankStarter ? materialized : [...prev, ...materialized];
        });
        setActivePageId(materialized[0].id);
        setSelection({ objectIds: [], strokeIds: [] });
        setView({ panX: 0, panY: 0, zoom: 1 });
        setLayerPanelOpen(true);

        if (deck.truncatedByLimit) {
          showToast(
            `Imported ${deck.importedSlidesCount}/${deck.originalTotalSlides} slides (Limit ${slideLimits.maxSlides} · Batch 1–${batch0.endIndex} active)`
          );
        } else if (batch0.totalBatches > 1) {
          showToast(
            `Imported ${deck.importedSlidesCount} slides · Batch 1–${batch0.endIndex} active`
          );
        } else {
          showToast(`Imported ${deck.importedSlidesCount} slides from ${deck.deckTitle}`);
        }
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Failed to import PDF / PPTX';
        showToast(msg);
      } finally {
        setImportingSlides(false);
      }
    },
    [deviceConfig.memoryMode, getViewportCenterWorld, showToast, slideLimits]
  );

  const handleSwitchDeckBatch = useCallback(
    async (targetBatchIndex: number, explicitPageId?: string) => {
      if (!activeBatchInfo) return;
      const deck = slideDeckRegistryRef.current.get(activeBatchInfo.deckId);
      if (!deck) {
        showToast('Re-import the PDF/PPTX file to load off-batch slides');
        return;
      }

      setImportingSlides(true);
      try {
        const range = computeBatchRange(
          activeBatchInfo.totalSlides,
          targetBatchIndex,
          slideLimits.activeBatchSize
        );
        const nextPages = await applySlideBatchWindow(
          pagesRef.current,
          deck,
          range.startIndex,
          range.endIndex,
          deviceConfig.memoryMode,
          createId,
          getViewportCenterWorld()
        );
        setPages(nextPages);

        if (explicitPageId) {
          setActivePageId(explicitPageId);
        } else {
          const firstSlideInBatch = nextPages.find(
            (p) =>
              p.slideBatchMeta?.deckId === deck.deckId &&
              p.slideBatchMeta.slideIndex === range.startIndex
          );
          if (firstSlideInBatch) {
            setActivePageId(firstSlideInBatch.id);
          }
        }
        setSelection({ objectIds: [], strokeIds: [] });
        showToast(
          `Loaded Batch ${range.batchIndex + 1}/${range.totalBatches} (Slides ${range.startIndex + 1}–${range.endIndex})`
        );
      } finally {
        setImportingSlides(false);
      }
    },
    [
      activeBatchInfo,
      deviceConfig.memoryMode,
      getViewportCenterWorld,
      showToast,
      slideLimits.activeBatchSize,
    ]
  );

  const resolvePageForExport = useCallback(
    async (page: BoardPage): Promise<BoardPage> => {
      const meta = page.slideBatchMeta;
      if (!meta || meta.isMaterialized) return page;
      const deck = slideDeckRegistryRef.current.get(meta.deckId);
      if (!deck) return page;
      try {
        const rendered = await deck.renderSlide(meta.slideIndex, deviceConfig.memoryMode);
        const centerWorld = getViewportCenterWorld();
        return {
          ...page,
          objects: [
            {
              id: `exp_${page.id}`,
              kind: 'image',
              src: rendered.imageDataUrl,
              alt: `Slide ${meta.slideIndex + 1}`,
              x: centerWorld.x - rendered.width / 2,
              y: centerWorld.y - rendered.height / 2,
              width: rendered.width,
              height: rendered.height,
            },
            ...page.objects,
          ],
        };
      } catch {
        return page;
      }
    },
    [deviceConfig.memoryMode, getViewportCenterWorld]
  );

  const handleSelectPage = useCallback(
    async (pid: string) => {
      const target = pages.find((p) => p.id === pid);
      if (!target) return;
      if (target.slideBatchMeta && !target.slideBatchMeta.isMaterialized) {
        const deck = slideDeckRegistryRef.current.get(target.slideBatchMeta.deckId);
        if (deck) {
          const targetBatch = getBatchForSlideIndex(
            target.slideBatchMeta.slideIndex,
            slideLimits.activeBatchSize
          );
          await handleSwitchDeckBatch(targetBatch, pid);
          return;
        }
      }
      setActivePageId(pid);
      setSelection({ objectIds: [], strokeIds: [] });
    },
    [handleSwitchDeckBatch, pages, slideLimits.activeBatchSize]
  );

  // Zoom controls (always strict Zoom controls, never merged into Hands-Free mode)
  const zoomCenterAnchor = () => ({
    x: window.innerWidth / 2,
    y: window.innerHeight / 2,
  });

  const handleZoomIn = () => {
    setView((prev) => zoomAtPoint(prev, prev.zoom * 1.25, zoomCenterAnchor()));
  };

  const handleZoomOut = () => {
    setView((prev) => zoomAtPoint(prev, prev.zoom / 1.25, zoomCenterAnchor()));
  };

  const handleResetZoom = () => {
    setView((prev) => zoomAtPoint(prev, 1, zoomCenterAnchor()));
  };

  const handleResetPan = () => {
    setView({ panX: 0, panY: 0, zoom: 1 });
  };

  const handleToggleHideIntroOnStartup = useCallback((nextHide: boolean) => {
    setHideIntroOnStartup(nextHide);
    saveHideIntroOnStartup(nextHide);
  }, []);

  const handleProjectFileSelected = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      try {
        const text = await file.text();
        const parsed = parseBoardProjectJson(text);
        if (!parsed) {
          showToast('Invalid .board.json project file');
          return;
        }
        for (const deck of slideDeckRegistryRef.current.values()) {
          deck.destroy?.();
        }
        slideDeckRegistryRef.current.clear();
        setPages(parsed.pages);
        setActivePageId(parsed.activePageId);
        setHistoryByPage({});
        setSelection({ objectIds: [], strokeIds: [] });
        setView({ panX: 0, panY: 0, zoom: 1 });
        setIntroOpen(false);
        showToast(
          `Loaded "${file.name}" (${parsed.pages.length} ${
            parsed.pages.length === 1 ? 'page' : 'pages'
          })`
        );
      } catch {
        showToast('Could not read project file');
      }
    },
    [showToast]
  );

  const handleIntroDeckFileSelected = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      setIntroOpen(false);
      void handleImportPresentationFile(file);
    },
    [handleImportPresentationFile]
  );

  const editingTextObj = editingTextId
    ? activePage.objects.find((o) => o.id === editingTextId && o.kind === 'text')
    : undefined;

  return (
    <main
      className="relative h-screen w-screen overflow-hidden bg-white"
      onDragOver={(e) => {
        if (e.dataTransfer?.types?.includes('Files')) {
          e.preventDefault();
        }
      }}
      onDrop={(e) => {
        const file = e.dataTransfer?.files?.[0];
        if (!file) return;
        const lower = file.name.toLowerCase();
        if (lower.endsWith('.pdf') || lower.endsWith('.pptx')) {
          e.preventDefault();
          void handleImportPresentationFile(file);
        }
      }}
    >
      {/* Hidden File Input for Image Import */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleImageFileSelected}
      />

      {/* Hidden File Input for Quick-Start PDF / PPTX Import from Intro Page */}
      <input
        ref={introDeckInputRef}
        type="file"
        accept=".pdf,.pptx,application/pdf,application/vnd.openxmlformats-officedocument.presentationml.presentation"
        className="hidden"
        onChange={handleIntroDeckFileSelected}
      />

      {/* Hidden File Input for Open Saved Project (.board.json) */}
      <input
        ref={projectFileInputRef}
        type="file"
        accept=".json,.board.json,application/json"
        className="hidden"
        onChange={(e) => {
          void handleProjectFileSelected(e);
        }}
      />

      {/* Central Fullscreen Interactive Canvas */}
      <BoardCanvas
        page={activePage}
        view={view}
        activeTool={activeTool}
        penSettings={penSettings}
        eraserSettings={eraserSettings}
        activeLineKind={activeLineKind}
        activeShapeKind={activeShapeKind}
        selection={selection}
        hasOpenOverlay={hasOpenOverlay || introOpen}
        pinchSensitivity={pinchSensitivity}
        rulerGuideEnabled={futureHooks.rulerGuideEnabled}
        drawingLocked={futureHooks.drawingLocked || hudEditing || introOpen}
        createId={createId}
        onViewChange={setView}
        onDismissOverlays={dismissOverlays}
        onCommitPageMutation={commitPageMutation}
        onSelectionChange={setSelection}
        onRotateSelected={handleRotateSelected}
        onDuplicateSelected={handleDuplicateSelected}
        onDeleteSelected={handleDeleteSelected}
        onEditTextObject={(objId) => {
          setEditingTextId(objId);
          setTextModalOpen(true);
        }}
        onUpdateGridDensity={(objId, density) => {
          commitPageMutation(
            (prev) => ({
              ...prev,
              objects: prev.objects.map((o) =>
                o.id === objId && o.kind === 'graph' ? { ...o, gridDensity: density } : o
              ),
            }),
            true
          );
        }}
      />

      {/* Top Bar (Slide/Layer Drawer, Undo/Redo, Zoom) */}
      <TopBar
        uiHidden={uiHidden}
        canUndo={currentHistory.past.length > 0}
        canRedo={currentHistory.future.length > 0}
        layerPanelOpen={layerPanelOpen}
        zoomPanelOpen={zoomPanelOpen}
        zoomPercent={Math.round(view.zoom * 100)}
        hudLayout={activeHudLayout}
        viewport={viewport}
        hudEditing={hudEditing}
        selectedHudItem={selectedHudItem}
        onSelectHudItem={setSelectedHudItem}
        onMoveHudItem={handleMoveHudItem}
        onToggleLayerPanel={() => {
          setZoomPanelOpen(false);
          setPenPanelOpen(false);
          setEraserPanelOpen(false);
          setMainMenuOpen(false);
          setLayerPanelOpen((v) => !v);
        }}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onToggleZoomPanel={() => {
          setLayerPanelOpen(false);
          setPenPanelOpen(false);
          setEraserPanelOpen(false);
          setMainMenuOpen(false);
          setZoomPanelOpen((v) => !v);
        }}
      />

      {/* Bottom Bar (Up-Arrow Main Menu, Pen + Eraser, Hide/Unhide Eye) */}
      <BottomBar
        uiHidden={uiHidden}
        activeTool={activeTool}
        penColor={penSettings.color}
        penType={penSettings.penType}
        mainMenuOpen={mainMenuOpen}
        penPanelOpen={penPanelOpen}
        eraserPanelOpen={eraserPanelOpen}
        hudLayout={activeHudLayout}
        viewport={viewport}
        hudEditing={hudEditing}
        selectedHudItem={selectedHudItem}
        onSelectHudItem={setSelectedHudItem}
        onMoveHudItem={handleMoveHudItem}
        onToggleMainMenu={() => {
          setLayerPanelOpen(false);
          setZoomPanelOpen(false);
          setPenPanelOpen(false);
          setEraserPanelOpen(false);
          setMainMenuOpen((v) => !v);
        }}
        onPenClick={() => {
          setActiveTool('pen');
          setSelection({ objectIds: [], strokeIds: [] });
          setLayerPanelOpen(false);
          setZoomPanelOpen(false);
          setEraserPanelOpen(false);
          setMainMenuOpen(false);
          setPenPanelOpen((v) => !v);
        }}
        onEraserClick={() => {
          setActiveTool('eraser');
          setSelection({ objectIds: [], strokeIds: [] });
          setLayerPanelOpen(false);
          setZoomPanelOpen(false);
          setPenPanelOpen(false);
          setMainMenuOpen(false);
          setEraserPanelOpen((v) => !v);
        }}
        onToggleHideUi={() => {
          dismissOverlays();
          setUiHidden((v) => !v);
        }}
      />

      {/* Left Slide Page / Layer Drawer */}
      <PageLayerDrawer
        open={layerPanelOpen && !uiHidden && !hudEditing}
        pages={pages}
        activePageId={activePage.id}
        slideLimits={slideLimits}
        activeBatchInfo={activeBatchInfo}
        importingSlides={importingSlides}
        onSelectPage={(pid) => {
          void handleSelectPage(pid);
        }}
        onNewPage={handleNewPage}
        onDuplicatePage={handleDuplicatePage}
        onDeletePage={handleDeletePage}
        onRenamePage={handleRenamePage}
        onImportPresentationFile={(file) => {
          void handleImportPresentationFile(file);
        }}
        onSwitchBatch={(batchIdx) => {
          void handleSwitchDeckBatch(batchIdx);
        }}
        onClose={() => setLayerPanelOpen(false)}
      />

      {/* Smart-Anchored Zoom Control Popover */}
      <ZoomPopover
        open={zoomPanelOpen && !uiHidden && !hudEditing}
        zoomPercent={Math.round(view.zoom * 100)}
        pinchSensitivity={pinchSensitivity}
        anchorPosition={zoomPanelAnchor}
        onSensitivityChange={handleSensitivityChange}
        onZoomIn={handleZoomIn}
        onZoomOut={handleZoomOut}
        onResetZoom={handleResetZoom}
        onResetPan={handleResetPan}
      />

      {/* Smart-Anchored Pen Panel (All 6 Pens + Size + 8 Colors + Opacity) */}
      <PenPanel
        open={penPanelOpen && !uiHidden && !hudEditing}
        settings={penSettings}
        customColors={futureHooks.customColors}
        anchorPosition={penPanelAnchor}
        onChange={(next) => {
          setPenSettings((prev) => ({ ...prev, ...next }));
          setActiveTool('pen');
        }}
        onClose={() => setPenPanelOpen(false)}
      />

      {/* Smart-Anchored Eraser Panel (Size + Normal Eraser + Erase Selected Area + Clear All) */}
      <EraserPanel
        open={eraserPanelOpen && !uiHidden && !hudEditing}
        settings={eraserSettings}
        anchorPosition={eraserPanelAnchor}
        onChange={(next) => {
          setEraserSettings((prev) => ({ ...prev, ...next }));
          setActiveTool('eraser');
        }}
        onSelectAreaMode={() => {
          setEraserSettings((prev) => ({ ...prev, mode: 'area' }));
          setActiveTool('eraser');
        }}
        onClearAll={() => {
          if (activePage.objects.length > 0 || activePage.strokes.length > 0) {
            commitPageMutation((prev) => ({ ...prev, objects: [], strokes: [] }), true);
            setSelection({ objectIds: [], strokeIds: [] });
          }
        }}
        onClose={() => setEraserPanelOpen(false)}
      />

      {/* Custom HUD Editor (Device HUD Templates + Manual Drag & Resize) */}
      <CustomHudEditor
        open={hudEditing}
        draftLayout={draftHudLayout}
        selectedItemId={selectedHudItem}
        onSelectItem={setSelectedHudItem}
        onApplyPreset={handleApplyHudPreset}
        onScaleItem={handleScaleHudItem}
        onScaleAll={handleScaleAllHudItems}
        onResetDefault={handleResetDefaultHud}
        onCancel={handleCancelHudEdit}
        onSaveAndExit={handleSaveAndExitHud}
      />

      {/* Main Menu Bottom Sheet (7 Left-to-Right Sections) */}
      <MainMenuSheet
        open={mainMenuOpen && !uiHidden}
        activeTool={activeTool}
        activeLineKind={activeLineKind}
        activeShapeKind={activeShapeKind}
        onClose={() => setMainMenuOpen(false)}
        onSaveBoard={() => {
          const ok = saveBoardToStorage(pages, activePage.id);
          setMainMenuOpen(false);
          showToast(
            ok
              ? 'Board saved to app storage'
              : 'Browser storage full — use Export → Board Project (.board.json)'
          );
        }}
        onOpenExportModal={() => {
          setMainMenuOpen(false);
          setExportModalOpen(true);
        }}
        onShareBoard={async () => {
          setMainMenuOpen(false);
          const result = await shareBoardPage(activePage);
          showToast(result === 'shared' ? 'Shared board note' : 'Downloaded PNG image to share');
        }}
        onSelectTool={(tool) => {
          setActiveTool(tool);
          if (tool !== 'select' && tool !== 'rect-select' && tool !== 'lasso-select') {
            setSelection({ objectIds: [], strokeIds: [] });
          }
        }}
        onSelectShapeDraw={handleSelectShapeDraw}
        onSelectLineDraw={(kind) => {
          setActiveLineKind(kind);
          setActiveTool('line-draw');
          setSelection({ objectIds: [], strokeIds: [] });
        }}
        onOpenBgModal={() => {
          setMainMenuOpen(false);
          setBgModalOpen(true);
        }}
        onTriggerImageUpload={() => {
          fileInputRef.current?.click();
        }}
        onOpenTextModal={() => {
          setEditingTextId(null);
          setMainMenuOpen(false);
          setTextModalOpen(true);
        }}
        onOpenEmojiModal={() => {
          setMainMenuOpen(false);
          setEmojiModalOpen(true);
        }}
        onInsertGraph={handleInsertGraph}
        onOpenTemplateCharts={() => {
          setMainMenuOpen(false);
          setTemplateLibraryOpen(true);
        }}
        onOpenSettings={() => {
          setMainMenuOpen(false);
          setSettingsModalOpen(true);
        }}
        pwaInstallable={pwaInstallable}
        onOpenDownloadModal={() => {
          setMainMenuOpen(false);
          setDownloadModalOpen(true);
        }}
      />

      {/* Sub-Modals */}
      <ExportModal
        open={exportModalOpen}
        pageCount={pages.length}
        onExportPDF={async () => {
          await exportPagesAsPDF(pages, resolvePageForExport);
          showToast('Exported PDF');
        }}
        onExportPNG={() => {
          exportPageAsPNG(activePage);
          showToast('Exported PNG');
        }}
        onExportJPG={() => {
          exportPageAsJPG(activePage);
          showToast('Exported JPG');
        }}
        onExportPPT={async () => {
          await exportPagesAsPPTX(pages, resolvePageForExport);
          showToast('Exported PowerPoint (.pptx)');
        }}
        onExportProjectJson={() => {
          exportBoardAsProjectJson(pages, activePage.id);
          showToast('Exported Board Project (.board.json)');
        }}
        onClose={() => setExportModalOpen(false)}
      />

      <BgColorModal
        open={bgModalOpen}
        currentBg={activePage.background}
        onSelectBg={(bg: BackgroundKind) => {
          commitPageMutation((prev) => ({ ...prev, background: bg }), true);
        }}
        onClose={() => setBgModalOpen(false)}
      />

      <TextInsertModal
        open={textModalOpen}
        initialText={editingTextObj?.kind === 'text' ? editingTextObj.text : ''}
        initialFontSize={editingTextObj?.kind === 'text' ? editingTextObj.fontSize : 24}
        initialColor={
          editingTextObj?.kind === 'text'
            ? editingTextObj.color
            : activePage.background === 'black'
            ? '#f8fafc'
            : '#111827'
        }
        isEditing={Boolean(editingTextObj)}
        onSubmit={handleInsertOrUpdateText}
        onClose={() => {
          setTextModalOpen(false);
          setEditingTextId(null);
        }}
      />

      <EmojiPickerModal
        open={emojiModalOpen}
        onSelectEmoji={handleInsertEmoji}
        onClose={() => setEmojiModalOpen(false)}
      />

      <DownloadAppModal
        open={downloadModalOpen}
        isInstallable={pwaInstallable}
        isInstalled={pwaInstalled}
        isIOS={pwaIsIOS}
        isInIframe={pwaInIframe}
        onTriggerInstall={handleTriggerPwaInstall}
        onClose={() => setDownloadModalOpen(false)}
      />

      <SettingsModal
        open={settingsModalOpen}
        config={deviceConfig}
        currentHudPresetId={savedHudLayout.presetId}
        onSaveConfig={handleSaveDeviceConfig}
        onOpenCustomHud={handleOpenCustomHud}
        onOpenIntroPage={() => {
          dismissOverlays();
          setIntroOpen(true);
        }}
        onClose={() => setSettingsModalOpen(false)}
      />

      <WelcomeLandingOverlay
        open={introOpen}
        hideOnStartup={hideIntroOnStartup}
        onToggleHideOnStartup={handleToggleHideIntroOnStartup}
        onLaunchBoard={() => setIntroOpen(false)}
        onImportPdfPpt={() => {
          setIntroOpen(false);
          setLayerPanelOpen(true);
          introDeckInputRef.current?.click();
        }}
        onOpenSavedProject={() => {
          projectFileInputRef.current?.click();
        }}
        onInstallOfflineApp={() => {
          setDownloadModalOpen(true);
        }}
      />

      {/* Quiet Offline Indicator Pill (shown only when disconnected) */}
      {!isOnline && (
        <div
          role="status"
          aria-live="polite"
          data-testid="offline-indicator"
          className="glass-dock pointer-events-none fixed bottom-20 left-1/2 z-40 flex -translate-x-1/2 items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold text-amber-800"
        >
          <span className="h-2 w-2 animate-pulse rounded-full bg-amber-500" />
          <span>Offline Mode · Cached &amp; Saved Locally</span>
        </div>
      )}

      <SavedChartTemplatesModal
        open={templateLibraryOpen}
        templates={chartTemplates}
        onInsertTemplate={handleInsertCustomTemplate}
        onCreateNew={() => {
          setEditingTemplate(null);
          setTemplateLibraryOpen(false);
          setTemplateBuilderOpen(true);
        }}
        onEditTemplate={(tpl) => {
          setEditingTemplate(tpl);
          setTemplateLibraryOpen(false);
          setTemplateBuilderOpen(true);
        }}
        onDeleteTemplate={handleDeleteCustomTemplate}
        onClose={() => setTemplateLibraryOpen(false)}
      />

      <ChartTemplateBuilderModal
        open={templateBuilderOpen}
        initialTemplate={editingTemplate}
        onSaveTemplate={handleSaveCustomTemplate}
        onClose={() => {
          setTemplateBuilderOpen(false);
          setEditingTemplate(null);
          setTemplateLibraryOpen(true);
        }}
      />

      {/* Quiet Toast Feedback */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed top-18 left-1/2 z-50 -translate-x-1/2 rounded-full bg-slate-900/90 px-4 py-1.5 text-xs font-medium text-white shadow-lg"
        >
          {toastMessage}
        </div>
      )}
    </main>
  );
}
