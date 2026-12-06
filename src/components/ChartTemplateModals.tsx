import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  LineChart,
  Pencil,
  PieChart,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type { GraphObject } from '../types/board';
import { renderGraphPreview } from '../utils/boardRenderer';
import {
  CHART_TEMPLATE_COLORS,
  computePieSlices,
  createBlankTemplate,
  templateToGraphObject,
  type CustomChartTemplate,
  type CustomChartType,
  type PieSliceItem,
  type SeriesDataPoint,
} from '../utils/chartTemplates';

/* =========================================================
 * Canvas Preview Widget (shared by Cards & Live Builder)
 * ========================================================= */
interface ChartPreviewCanvasProps {
  template: CustomChartTemplate;
  width: number;
  height: number;
  className?: string;
}

const ChartPreviewCanvas: React.FC<ChartPreviewCanvasProps> = ({
  template,
  width,
  height,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const graphObj: GraphObject = useMemo(
    () => templateToGraphObject(template, { x: 250, y: 180 }, 'preview'),
    [template]
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    renderGraphPreview(ctx, width, height, graphObj, false);
    ctx.restore();
  }, [graphObj, height, width]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width, height }}
      className={`block ${className}`}
    />
  );
};

function getTemplateSubtitle(tpl: CustomChartTemplate): string {
  switch (tpl.chartType) {
    case 'pie': {
      const count = tpl.pieSlices?.length ?? 0;
      return `Pie Chart · ${count} ${count === 1 ? 'slice' : 'slices'}`;
    }
    case 'bar': {
      const count = tpl.dataPoints?.length ?? 0;
      const step = tpl.yStep ? `Step ${tpl.yStep}` : 'Auto';
      return `Bar Graph · ${count} bars · ${step}`;
    }
    case 'line': {
      const count = tpl.dataPoints?.length ?? 0;
      const step = tpl.yStep ? `Step ${tpl.yStep}` : 'Auto';
      return `Line Graph · ${count} pts · ${step}`;
    }
    case 'xy-axis':
      return `X-Y Axis · Step ${tpl.xyXStep ?? 1} / ${tpl.xyYStep ?? 1}`;
  }
}

/* =========================================================
 * Saved Chart Templates Library Modal
 * ========================================================= */
interface SavedChartTemplatesModalProps {
  open: boolean;
  templates: CustomChartTemplate[];
  onInsertTemplate: (tpl: CustomChartTemplate) => void;
  onCreateNew: () => void;
  onEditTemplate: (tpl: CustomChartTemplate) => void;
  onDeleteTemplate: (id: string) => void;
  onClose: () => void;
}

export const SavedChartTemplatesModal: React.FC<SavedChartTemplatesModalProps> = ({
  open,
  templates,
  onInsertTemplate,
  onCreateNew,
  onEditTemplate,
  onDeleteTemplate,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <section
        role="dialog"
        aria-label="Saved Chart Templates"
        onClick={(e) => e.stopPropagation()}
        onPointerDown={(e) => e.stopPropagation()}
        className="glass-panel flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl"
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-900/10 px-5 py-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">Saved Chart Templates</h2>
            <p className="text-xs text-slate-600">
              Tap a saved chart to place it on the board, or build a custom one before class
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onCreateNew}
              aria-label="Create New Template"
              className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition-all hover:bg-blue-700 active:scale-[0.97]"
            >
              <Plus className="h-4 w-4" />
              <span>Create New Template</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Saved Chart Templates"
              className="glass-orb flex h-8 w-8 items-center justify-center rounded-full text-slate-700"
            >
              <X className="relative z-10 h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Grid of Saved Templates */}
        <div className="flex-1 overflow-y-auto bg-slate-50/70 p-5">
          {templates.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
              <BarChart3 className="mb-2 h-8 w-8 text-slate-400" />
              <p className="text-sm font-semibold text-slate-700">
                No saved chart templates yet
              </p>
              <p className="mt-1 mb-4 text-xs text-slate-500">
                Create reusable Pie Charts, Bar Graphs, Line Graphs, or custom X-Y Axis scales.
              </p>
              <button
                type="button"
                onClick={onCreateNew}
                className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                <Plus className="h-4 w-4" />
                <span>Create First Template</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {templates.map((tpl) => (
                <div
                  key={tpl.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    onInsertTemplate(tpl);
                    onClose();
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onInsertTemplate(tpl);
                      onClose();
                    }
                  }}
                  className="group flex cursor-pointer flex-col overflow-hidden rounded-xl border border-slate-200 bg-white text-left shadow-sm transition-all hover:border-blue-400 hover:shadow-md"
                >
                  <div className="flex items-center justify-center border-b border-slate-100 bg-slate-50/60 p-2">
                    <ChartPreviewCanvas
                      template={tpl}
                      width={216}
                      height={144}
                      className="rounded-lg"
                    />
                  </div>
                  <div className="flex flex-1 flex-col justify-between gap-2 p-3">
                    <div>
                      <h3 className="truncate text-sm font-semibold text-slate-900">
                        {tpl.name}
                      </h3>
                      <p className="font-mono-num mt-0.5 text-[11px] text-slate-500">
                        {getTemplateSubtitle(tpl)}
                      </p>
                    </div>
                    <div className="flex items-center justify-between pt-1">
                      <span className="rounded-lg bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-700 group-hover:bg-blue-600 group-hover:text-white">
                        Insert
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onEditTemplate(tpl);
                          }}
                          aria-label={`Edit ${tpl.name}`}
                          title="Edit Template"
                          className="flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 text-slate-600 hover:bg-slate-100"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteTemplate(tpl.id);
                          }}
                          aria-label={`Delete ${tpl.name}`}
                          title="Delete Template"
                          className="flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};

/* =========================================================
 * "+ Create New Template" / Edit Chart Builder Modal
 * ========================================================= */
interface ChartTemplateBuilderModalProps {
  open: boolean;
  initialTemplate: CustomChartTemplate | null;
  onSaveTemplate: (tpl: CustomChartTemplate, insertAfterSave: boolean) => void;
  onClose: () => void;
}

const CHART_TYPE_OPTIONS: Array<{
  type: CustomChartType;
  label: string;
  icon: React.ReactNode;
}> = [
  { type: 'pie', label: 'Pie Chart', icon: <PieChart className="h-4 w-4" /> },
  { type: 'bar', label: 'Bar Graph', icon: <BarChart3 className="h-4 w-4" /> },
  { type: 'line', label: 'Line Graph', icon: <LineChart className="h-4 w-4" /> },
  {
    type: 'xy-axis',
    label: 'X-Y Axis Scale',
    icon: (
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M12 3v18" />
        <path d="M3 12h18" />
      </svg>
    ),
  },
];

export const ChartTemplateBuilderModal: React.FC<ChartTemplateBuilderModalProps> = ({
  open,
  initialTemplate,
  onSaveTemplate,
  onClose,
}) => {
  const [draft, setDraft] = useState<CustomChartTemplate>(() =>
    createBlankTemplate('bar')
  );

  useEffect(() => {
    if (open) {
      if (initialTemplate) {
        setDraft(JSON.parse(JSON.stringify(initialTemplate)) as CustomChartTemplate);
      } else {
        setDraft(createBlankTemplate('bar'));
      }
    }
  }, [open, initialTemplate]);

  const pieSlicesComputed = useMemo(() => {
    if (draft.chartType !== 'pie' || !draft.pieSlices) return [];
    return computePieSlices(
      draft.pieSlices.map((s) => s.value),
      draft.pieSlices.map((s) => s.label),
      draft.pieSlices.map((s) => s.color)
    );
  }, [draft.chartType, draft.pieSlices]);

  if (!open) return null;

  const isEditing = Boolean(initialTemplate);

  const handleSwitchChartType = (nextType: CustomChartType) => {
    if (nextType === draft.chartType) return;
    const base = createBlankTemplate(nextType);
    setDraft((prev) => ({
      ...base,
      id: prev.id,
      name: prev.name.startsWith('Custom ') ? base.name : prev.name,
      createdAt: prev.createdAt,
      updatedAt: Date.now(),
    }));
  };

  const addPieSlice = () => {
    setDraft((prev) => {
      const slices = prev.pieSlices ?? [];
      const nextIdx = slices.length;
      const nextSlice: PieSliceItem = {
        id: `ps_${Date.now().toString(36)}_${nextIdx}`,
        label: `Part ${nextIdx + 1}`,
        value: 10,
        color: CHART_TEMPLATE_COLORS[nextIdx % CHART_TEMPLATE_COLORS.length],
      };
      return { ...prev, pieSlices: [...slices, nextSlice], updatedAt: Date.now() };
    });
  };

  const updatePieSlice = (idx: number, patch: Partial<PieSliceItem>) => {
    setDraft((prev) => {
      const slices = [...(prev.pieSlices ?? [])];
      slices[idx] = { ...slices[idx], ...patch };
      return { ...prev, pieSlices: slices, updatedAt: Date.now() };
    });
  };

  const removePieSlice = (idx: number) => {
    setDraft((prev) => {
      const slices = (prev.pieSlices ?? []).filter((_, i) => i !== idx);
      return { ...prev, pieSlices: slices, updatedAt: Date.now() };
    });
  };

  const addDataPoint = () => {
    setDraft((prev) => {
      const pts = prev.dataPoints ?? [];
      const nextIdx = pts.length;
      const step = prev.yStep ?? 5;
      const nextPt: SeriesDataPoint = {
        id: `dp_${Date.now().toString(36)}_${nextIdx}`,
        label: prev.chartType === 'line' ? `T${nextIdx + 1}` : String.fromCharCode(65 + (nextIdx % 26)),
        value: step * 2,
        color: CHART_TEMPLATE_COLORS[nextIdx % CHART_TEMPLATE_COLORS.length],
      };
      return { ...prev, dataPoints: [...pts, nextPt], updatedAt: Date.now() };
    });
  };

  const updateDataPoint = (idx: number, patch: Partial<SeriesDataPoint>) => {
    setDraft((prev) => {
      const pts = [...(prev.dataPoints ?? [])];
      pts[idx] = { ...pts[idx], ...patch };
      return { ...prev, dataPoints: pts, updatedAt: Date.now() };
    });
  };

  const removeDataPoint = (idx: number) => {
    setDraft((prev) => {
      const pts = (prev.dataPoints ?? []).filter((_, i) => i !== idx);
      return { ...prev, dataPoints: pts, updatedAt: Date.now() };
    });
  };

  const handleSubmit = (insertAfterSave: boolean) => {
    const cleaned: CustomChartTemplate = {
      ...draft,
      name: draft.name.trim() || 'Untitled Chart Template',
      updatedAt: Date.now(),
    };
    onSaveTemplate(cleaned, insertAfterSave);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <section
        role="dialog"
        aria-label={isEditing ? 'Edit Chart Template' : 'Create Chart Template'}
        onClick={(e) => e.stopPropagation()}
        onPointerDown={(e) => e.stopPropagation()}
        className="glass-panel flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-900/10 px-5 py-3.5">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              {isEditing ? 'Edit Chart Template' : 'Create New Chart Template'}
            </h2>
            <p className="text-xs text-slate-600">
              Configure custom values, labels, and axis step intervals with live preview
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Chart Builder"
            className="glass-orb flex h-8 w-8 items-center justify-center rounded-full text-slate-700"
          >
            <X className="relative z-10 h-4 w-4" />
          </button>
        </div>

        {/* Body: Live Preview + Config Form */}
        <div className="grid flex-1 grid-cols-1 overflow-y-auto md:grid-cols-[1.05fr_1fr]">
          {/* Live Preview Pane */}
          <div className="flex flex-col items-center justify-center border-b border-slate-200 bg-slate-100/75 p-5 md:border-r md:border-b-0">
            <div className="mb-2 flex w-full items-center justify-between">
              <span className="text-[11px] font-bold tracking-wide text-slate-500 uppercase">
                Live Preview
              </span>
              <span className="font-mono-num text-[11px] text-slate-500">
                {getTemplateSubtitle(draft)}
              </span>
            </div>
            <div className="flex w-full items-center justify-center rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
              <ChartPreviewCanvas
                template={draft}
                width={380}
                height={270}
                className="max-w-full"
              />
            </div>
          </div>

          {/* Configuration Inputs Pane */}
          <div className="flex flex-col gap-4 p-5">
            {/* 1) Template Name */}
            <div>
              <label
                htmlFor="chart-template-name"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Template Name
              </label>
              <input
                id="chart-template-name"
                type="text"
                value={draft.name}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, name: e.target.value }))
                }
                placeholder="e.g., Class 9 Pie Chart, 5-Interval Bar Graph"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
              />
            </div>

            {/* 2) Chart Type Selector */}
            <div>
              <span className="mb-1.5 block text-xs font-semibold text-slate-700">
                Chart Type
              </span>
              <div className="grid grid-cols-2 gap-2">
                {CHART_TYPE_OPTIONS.map((opt) => {
                  const active = draft.chartType === opt.type;
                  return (
                    <button
                      key={opt.type}
                      type="button"
                      onClick={() => handleSwitchChartType(opt.type)}
                      aria-pressed={active}
                      className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-all ${
                        active
                          ? 'border-blue-600 bg-blue-50 text-blue-700 ring-2 ring-blue-500/20'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {opt.icon}
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3A) Pie Chart Slices */}
            {draft.chartType === 'pie' && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700">
                    Pie Slices (Auto-calculates %)
                  </span>
                  <button
                    type="button"
                    onClick={addPieSlice}
                    className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-blue-600 hover:bg-blue-50"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add Slice</span>
                  </button>
                </div>

                <div className="space-y-2">
                  {(draft.pieSlices ?? []).map((slice, idx) => (
                    <div
                      key={slice.id}
                      className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-2"
                    >
                      <input
                        type="color"
                        aria-label={`Slice ${idx + 1} color`}
                        value={slice.color}
                        onChange={(e) =>
                          updatePieSlice(idx, { color: e.target.value })
                        }
                        className="h-7 w-7 shrink-0 cursor-pointer rounded-md border border-slate-300 bg-white p-0.5"
                      />
                      <input
                        type="text"
                        aria-label={`Slice ${idx + 1} label`}
                        value={slice.label}
                        onChange={(e) =>
                          updatePieSlice(idx, { label: e.target.value })
                        }
                        placeholder="Label"
                        className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900"
                      />
                      <input
                        type="number"
                        aria-label={`Slice ${idx + 1} value`}
                        min={0}
                        step="any"
                        value={slice.value}
                        onChange={(e) =>
                          updatePieSlice(idx, {
                            value: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        placeholder="Value"
                        className="font-mono-num w-20 rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900"
                      />
                      <span className="font-mono-num w-10 text-right text-[11px] font-semibold text-slate-600">
                        {pieSlicesComputed[idx]?.percent ?? 0}%
                      </span>
                      <button
                        type="button"
                        disabled={(draft.pieSlices?.length ?? 0) <= 1}
                        onClick={() => removePieSlice(idx)}
                        aria-label={`Remove slice ${idx + 1}`}
                        className="flex h-7 w-7 items-center justify-center rounded-full text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-30"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 3B) Bar Graph / Line Graph */}
            {(draft.chartType === 'bar' || draft.chartType === 'line') && (
              <div className="space-y-3">
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-700">
                      Y-Axis Interval / Step &amp; Range
                    </span>
                    <div className="flex items-center gap-1">
                      {[2, 5, 10].map((stepPreset) => (
                        <button
                          key={stepPreset}
                          type="button"
                          onClick={() =>
                            setDraft((prev) => ({ ...prev, yStep: stepPreset }))
                          }
                          className={`font-mono-num rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                            draft.yStep === stepPreset
                              ? 'bg-blue-600 text-white'
                              : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          Step {stepPreset}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label
                        htmlFor="chart-y-min"
                        className="mb-0.5 block text-[11px] font-medium text-slate-600"
                      >
                        Y Min
                      </label>
                      <input
                        id="chart-y-min"
                        type="number"
                        step="any"
                        value={draft.yMin ?? 0}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            yMin: Number(e.target.value) || 0,
                          }))
                        }
                        className="font-mono-num w-full rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="chart-y-max"
                        className="mb-0.5 block text-[11px] font-medium text-slate-600"
                      >
                        Y Max
                      </label>
                      <input
                        id="chart-y-max"
                        type="number"
                        step="any"
                        value={draft.yMax ?? 20}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            yMax: Number(e.target.value) || 0,
                          }))
                        }
                        className="font-mono-num w-full rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="chart-y-step"
                        className="mb-0.5 block text-[11px] font-medium text-slate-600"
                      >
                        Step Size
                      </label>
                      <input
                        id="chart-y-step"
                        type="number"
                        min={0.1}
                        step="any"
                        value={draft.yStep ?? 5}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            yStep: Math.max(0.1, Number(e.target.value) || 1),
                          }))
                        }
                        className="font-mono-num w-full rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900"
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-700">
                      {draft.chartType === 'bar' ? 'Bars (Label & Value)' : 'Data Points (Label & Value)'}
                    </span>
                    <button
                      type="button"
                      onClick={addDataPoint}
                      className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-blue-600 hover:bg-blue-50"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>{draft.chartType === 'bar' ? 'Add Bar' : 'Add Point'}</span>
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    {(draft.dataPoints ?? []).map((pt, idx) => (
                      <div
                        key={pt.id}
                        className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-2"
                      >
                        {draft.chartType === 'bar' && (
                          <input
                            type="color"
                            aria-label={`Bar ${idx + 1} color`}
                            value={
                              pt.color ??
                              CHART_TEMPLATE_COLORS[idx % CHART_TEMPLATE_COLORS.length]
                            }
                            onChange={(e) =>
                              updateDataPoint(idx, { color: e.target.value })
                            }
                            className="h-7 w-7 shrink-0 cursor-pointer rounded-md border border-slate-300 bg-white p-0.5"
                          />
                        )}
                        <input
                          type="text"
                          aria-label={`Item ${idx + 1} label`}
                          value={pt.label}
                          onChange={(e) =>
                            updateDataPoint(idx, { label: e.target.value })
                          }
                          placeholder="X Label"
                          className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900"
                        />
                        <input
                          type="number"
                          aria-label={`Item ${idx + 1} value`}
                          step="any"
                          value={pt.value}
                          onChange={(e) =>
                            updateDataPoint(idx, {
                              value: Number(e.target.value) || 0,
                            })
                          }
                          placeholder="Value"
                          className="font-mono-num w-24 rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900"
                        />
                        <button
                          type="button"
                          disabled={(draft.dataPoints?.length ?? 0) <= 1}
                          onClick={() => removeDataPoint(idx)}
                          aria-label={`Remove item ${idx + 1}`}
                          className="flex h-7 w-7 items-center justify-center rounded-full text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-30"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* 3C) X-Y Axis Scale */}
            {draft.chartType === 'xy-axis' && (
              <div className="space-y-3">
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-700">
                      X-Axis Scale &amp; Interval
                    </span>
                    <div className="flex items-center gap-1">
                      {[1, 2, 5, 10].map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() =>
                            setDraft((prev) => ({
                              ...prev,
                              xyXStep: s,
                              xyXMin: -s * 5,
                              xyXMax: s * 5,
                            }))
                          }
                          className={`font-mono-num rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                            draft.xyXStep === s
                              ? 'bg-blue-600 text-white'
                              : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          Step {s}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label
                        htmlFor="xy-x-min"
                        className="mb-0.5 block text-[11px] font-medium text-slate-600"
                      >
                        X Min
                      </label>
                      <input
                        id="xy-x-min"
                        type="number"
                        step="any"
                        value={draft.xyXMin ?? -10}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            xyXMin: Number(e.target.value) || 0,
                          }))
                        }
                        className="font-mono-num w-full rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="xy-x-max"
                        className="mb-0.5 block text-[11px] font-medium text-slate-600"
                      >
                        X Max
                      </label>
                      <input
                        id="xy-x-max"
                        type="number"
                        step="any"
                        value={draft.xyXMax ?? 10}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            xyXMax: Number(e.target.value) || 0,
                          }))
                        }
                        className="font-mono-num w-full rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="xy-x-step"
                        className="mb-0.5 block text-[11px] font-medium text-slate-600"
                      >
                        X Step
                      </label>
                      <input
                        id="xy-x-step"
                        type="number"
                        min={0.1}
                        step="any"
                        value={draft.xyXStep ?? 2}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            xyXStep: Math.max(0.1, Number(e.target.value) || 1),
                          }))
                        }
                        className="font-mono-num w-full rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900"
                      />
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-700">
                      Y-Axis Scale &amp; Interval
                    </span>
                    <div className="flex items-center gap-1">
                      {[1, 2, 5, 10].map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() =>
                            setDraft((prev) => ({
                              ...prev,
                              xyYStep: s,
                              xyYMin: -s * 5,
                              xyYMax: s * 5,
                            }))
                          }
                          className={`font-mono-num rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                            draft.xyYStep === s
                              ? 'bg-blue-600 text-white'
                              : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          Step {s}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label
                        htmlFor="xy-y-min"
                        className="mb-0.5 block text-[11px] font-medium text-slate-600"
                      >
                        Y Min
                      </label>
                      <input
                        id="xy-y-min"
                        type="number"
                        step="any"
                        value={draft.xyYMin ?? -10}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            xyYMin: Number(e.target.value) || 0,
                          }))
                        }
                        className="font-mono-num w-full rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="xy-y-max"
                        className="mb-0.5 block text-[11px] font-medium text-slate-600"
                      >
                        Y Max
                      </label>
                      <input
                        id="xy-y-max"
                        type="number"
                        step="any"
                        value={draft.xyYMax ?? 10}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            xyYMax: Number(e.target.value) || 0,
                          }))
                        }
                        className="font-mono-num w-full rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="xy-y-step"
                        className="mb-0.5 block text-[11px] font-medium text-slate-600"
                      >
                        Y Step
                      </label>
                      <input
                        id="xy-y-step"
                        type="number"
                        min={0.1}
                        step="any"
                        value={draft.xyYStep ?? 2}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            xyYStep: Math.max(0.1, Number(e.target.value) || 1),
                          }))
                        }
                        className="font-mono-num w-full rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => handleSubmit(false)}
            className="rounded-xl border border-blue-600 bg-white px-4 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-50"
          >
            Save Template
          </button>
          <button
            type="button"
            onClick={() => handleSubmit(true)}
            className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
          >
            Save &amp; Insert Now
          </button>
        </div>
      </section>
    </div>
  );
};
