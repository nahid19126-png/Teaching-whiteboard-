import type { GraphObject, Point } from '../types/board';

export type CustomChartType = 'pie' | 'bar' | 'line' | 'xy-axis';

export interface PieSliceItem {
  id: string;
  label: string;
  value: number;
  color: string;
}

export interface SeriesDataPoint {
  id: string;
  label: string;
  value: number;
  color?: string;
}

export interface CustomChartTemplate {
  id: string;
  name: string;
  chartType: CustomChartType;
  createdAt: number;
  updatedAt: number;
  pieSlices?: PieSliceItem[];
  dataPoints?: SeriesDataPoint[];
  yMin?: number;
  yMax?: number;
  yStep?: number;
  xyXMin?: number;
  xyXMax?: number;
  xyXStep?: number;
  xyYMin?: number;
  xyYMax?: number;
  xyYStep?: number;
}

export const CHART_TEMPLATE_COLORS = [
  '#2563EB',
  '#0EA5E9',
  '#16A34A',
  '#EA580C',
  '#9333EA',
  '#EAB308',
  '#DC2626',
  '#EC4899',
];

const TEMPLATES_STORAGE_KEY = 'smart_teaching_board_chart_templates_v1';

export function getDefaultSampleTemplates(): CustomChartTemplate[] {
  const now = Date.now();
  return [
    {
      id: 'preset_pie_math',
      name: 'Pie Chart (2 : 4 : 8 : 16)',
      chartType: 'pie',
      createdAt: now,
      updatedAt: now,
      pieSlices: [
        { id: 'ps1', label: 'A', value: 2, color: '#2563EB' },
        { id: 'ps2', label: 'B', value: 4, color: '#16A34A' },
        { id: 'ps3', label: 'C', value: 8, color: '#EA580C' },
        { id: 'ps4', label: 'D', value: 16, color: '#9333EA' },
      ],
    },
    {
      id: 'preset_bar_step5',
      name: 'Bar Graph (Step 5)',
      chartType: 'bar',
      createdAt: now,
      updatedAt: now,
      yMin: 0,
      yMax: 30,
      yStep: 5,
      dataPoints: [
        { id: 'dp1', label: 'A', value: 10, color: '#2563EB' },
        { id: 'dp2', label: 'B', value: 25, color: '#0EA5E9' },
        { id: 'dp3', label: 'C', value: 15, color: '#16A34A' },
        { id: 'dp4', label: 'D', value: 30, color: '#EA580C' },
      ],
    },
  ];
}

export function loadChartTemplates(): CustomChartTemplate[] {
  if (typeof localStorage === 'undefined') {
    return getDefaultSampleTemplates();
  }
  try {
    const raw = localStorage.getItem(TEMPLATES_STORAGE_KEY);
    if (raw === null) {
      const defaults = getDefaultSampleTemplates();
      localStorage.setItem(TEMPLATES_STORAGE_KEY, JSON.stringify(defaults));
      return defaults;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed as CustomChartTemplate[];
  } catch {
    return getDefaultSampleTemplates();
  }
}

export function saveChartTemplates(templates: CustomChartTemplate[]): boolean {
  if (typeof localStorage === 'undefined') return false;
  try {
    localStorage.setItem(TEMPLATES_STORAGE_KEY, JSON.stringify(templates));
    return true;
  } catch {
    return false;
  }
}

export function createBlankTemplate(chartType: CustomChartType): CustomChartTemplate {
  const now = Date.now();
  switch (chartType) {
    case 'pie':
      return {
        id: `tpl_${now.toString(36)}`,
        name: 'Custom Pie Chart',
        chartType: 'pie',
        createdAt: now,
        updatedAt: now,
        pieSlices: [
          { id: 's1', label: 'Part 1', value: 2, color: '#2563EB' },
          { id: 's2', label: 'Part 2', value: 4, color: '#16A34A' },
          { id: 's3', label: 'Part 3', value: 8, color: '#EA580C' },
        ],
      };
    case 'bar':
      return {
        id: `tpl_${now.toString(36)}`,
        name: 'Custom Bar Graph',
        chartType: 'bar',
        createdAt: now,
        updatedAt: now,
        yMin: 0,
        yMax: 20,
        yStep: 5,
        dataPoints: [
          { id: 'b1', label: 'A', value: 5, color: '#2563EB' },
          { id: 'b2', label: 'B', value: 15, color: '#0EA5E9' },
          { id: 'b3', label: 'C', value: 10, color: '#16A34A' },
          { id: 'b4', label: 'D', value: 20, color: '#EA580C' },
        ],
      };
    case 'line':
      return {
        id: `tpl_${now.toString(36)}`,
        name: 'Custom Line Graph',
        chartType: 'line',
        createdAt: now,
        updatedAt: now,
        yMin: 0,
        yMax: 20,
        yStep: 4,
        dataPoints: [
          { id: 'l1', label: 'T1', value: 4 },
          { id: 'l2', label: 'T2', value: 12 },
          { id: 'l3', label: 'T3', value: 8 },
          { id: 'l4', label: 'T4', value: 16 },
        ],
      };
    case 'xy-axis':
      return {
        id: `tpl_${now.toString(36)}`,
        name: 'Custom X-Y Axis',
        chartType: 'xy-axis',
        createdAt: now,
        updatedAt: now,
        xyXMin: -10,
        xyXMax: 10,
        xyXStep: 2,
        xyYMin: -10,
        xyYMax: 10,
        xyYStep: 2,
      };
  }
}

export interface AxisTicksResult {
  min: number;
  max: number;
  step: number;
  ticks: number[];
}

export function formatTickNumber(n: number): string {
  const rounded = Math.round(n * 1000) / 1000;
  return Number.isInteger(rounded) ? String(rounded) : String(rounded);
}

/**
 * Generates clean evenly spaced Y-axis ticks for Bar and Line graphs using custom min, max, and step.
 */
export function computeAxisTicks(
  values: number[],
  yMinRaw?: number,
  yMaxRaw?: number,
  yStepRaw?: number
): AxisTicksResult {
  const minVal = Number.isFinite(yMinRaw) ? (yMinRaw as number) : 0;
  const maxData = values.length > 0 ? Math.max(...values, minVal) : minVal + 100;
  const rawMax = Number.isFinite(yMaxRaw) ? Math.max(yMaxRaw as number, maxData) : Math.max(100, maxData);
  const span = Math.max(1, rawMax - minVal);

  let step =
    Number.isFinite(yStepRaw) && (yStepRaw as number) > 0
      ? (yStepRaw as number)
      : span / 4;

  // Align upper bound cleanly to an exact step multiple above minVal
  const stepCount = Math.max(1, Math.ceil((rawMax - minVal) / step));
  const effMax = minVal + stepCount * step;

  // Keep label count readable if user enters a very tiny step relative to range
  let labelStep = step;
  while ((effMax - minVal) / labelStep > 16) {
    labelStep *= 2;
  }

  const ticks: number[] = [];
  const count = Math.round((effMax - minVal) / labelStep);
  for (let i = 0; i <= count; i++) {
    const v = Math.round((minVal + i * labelStep) * 10000) / 10000;
    ticks.push(v === 0 ? 0 : v);
  }

  return {
    min: minVal,
    max: effMax,
    step: labelStep,
    ticks,
  };
}

/**
 * Generates evenly spaced tick values inside [min, max] for a custom X or Y coordinate axis.
 */
export function computeXYTicks(minRaw?: number, maxRaw?: number, stepRaw?: number): {
  min: number;
  max: number;
  step: number;
  ticks: number[];
} {
  const min = Number.isFinite(minRaw) ? (minRaw as number) : -5;
  const max = Number.isFinite(maxRaw) && (maxRaw as number) > min ? (maxRaw as number) : min + 10;
  let step = Number.isFinite(stepRaw) && (stepRaw as number) > 0 ? (stepRaw as number) : 1;

  while ((max - min) / step > 20) {
    step *= 2;
  }

  const ticks: number[] = [];
  // Align ticks around 0 when 0 falls inside or near range so origin stays crisp
  const startK = Math.ceil((min - 1e-9) / step);
  const endK = Math.floor((max + 1e-9) / step);
  for (let k = startK; k <= endK; k++) {
    const v = Math.round(k * step * 10000) / 10000;
    ticks.push(v === 0 ? 0 : v);
  }

  return { min, max, step, ticks };
}

export interface ComputedPieSlice {
  label: string;
  value: number;
  percent: number;
  color: string;
  displayText: string;
}

export function computePieSlices(
  values: number[],
  labels?: string[],
  colors?: string[]
): ComputedPieSlice[] {
  const safeValues = values.map((v) => (Number.isFinite(v) && v > 0 ? v : 0));
  const total = safeValues.reduce((acc, v) => acc + v, 0);
  const denom = total > 0 ? total : 1;

  return safeValues.map((val, idx) => {
    const pct = Math.round((val / denom) * 100);
    const rawLabel = labels?.[idx]?.trim() ?? '';
    const color = colors?.[idx] ?? CHART_TEMPLATE_COLORS[idx % CHART_TEMPLATE_COLORS.length];
    let displayText: string;
    if (!rawLabel) {
      displayText = `${pct}%`;
    } else if (rawLabel.endsWith('%') && rawLabel === `${pct}%`) {
      displayText = rawLabel;
    } else if (/^\d+(\.\d+)?%$/.test(rawLabel)) {
      displayText = rawLabel;
    } else {
      displayText = `${rawLabel} (${pct}%)`;
    }
    return {
      label: rawLabel || `Item ${idx + 1}`,
      value: val,
      percent: pct,
      color,
      displayText,
    };
  });
}

export function templateToGraphObject(
  tpl: CustomChartTemplate,
  center: Point,
  id: string
): GraphObject {
  const w = tpl.chartType === 'pie' ? 340 : 440;
  const h = tpl.chartType === 'pie' ? 340 : 310;
  const base: GraphObject = {
    id,
    kind: 'graph',
    graphType: tpl.chartType,
    x: center.x - w / 2,
    y: center.y - h / 2,
    width: w,
    height: h,
    gridDensity: 24,
    title: tpl.name.trim() || undefined,
  };

  if (tpl.chartType === 'pie') {
    const slices = tpl.pieSlices && tpl.pieSlices.length > 0 ? tpl.pieSlices : [];
    return {
      ...base,
      pieValues: slices.map((s) => Math.max(0.01, Number(s.value) || 0)),
      pieLabels: slices.map((s) => s.label),
      pieColors: slices.map((s) => s.color),
    };
  }

  if (tpl.chartType === 'bar') {
    const pts = tpl.dataPoints ?? [];
    return {
      ...base,
      barValues: pts.map((p) => Number(p.value) || 0),
      barLabels: pts.map((p) => p.label),
      barColors: pts.map((p, idx) => p.color ?? CHART_TEMPLATE_COLORS[idx % CHART_TEMPLATE_COLORS.length]),
      yMin: tpl.yMin ?? 0,
      yMax: tpl.yMax,
      yStep: tpl.yStep,
    };
  }

  if (tpl.chartType === 'line') {
    const pts = tpl.dataPoints ?? [];
    return {
      ...base,
      lineValues: pts.map((p) => Number(p.value) || 0),
      lineLabels: pts.map((p) => p.label),
      yMin: tpl.yMin ?? 0,
      yMax: tpl.yMax,
      yStep: tpl.yStep,
    };
  }

  return {
    ...base,
    xyXMin: tpl.xyXMin ?? -5,
    xyXMax: tpl.xyXMax ?? 5,
    xyXStep: tpl.xyXStep ?? 1,
    xyYMin: tpl.xyYMin ?? -5,
    xyYMax: tpl.xyYMax ?? 5,
    xyYStep: tpl.xyYStep ?? 1,
  };
}
