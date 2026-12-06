import type {
  BackgroundKind,
  BoardObject,
  BoardPage,
  GraphObject,
  LaserStroke,
  LineObject,
  Point,
  Rect,
  SelectionState,
  ShapeObject,
  Stroke,
  ViewportTransform,
} from '../types/board';
import {
  computeArrowEndAngle,
  getRotationHandlePosition,
  getSelectionFrame,
  isBoxedObject,
  type SelectionFrame,
} from './geometry';
import {
  computeAxisTicks,
  computePieSlices,
  computeXYTicks,
  formatTickNumber,
} from './chartTemplates';
import { getTextFontString, measureTextBox } from './textMetrics';

const imageCache = new Map<string, HTMLImageElement>();

export function getCachedImage(src: string, onLoad?: () => void): HTMLImageElement | null {
  const cached = imageCache.get(src);
  if (cached) {
    return cached.complete ? cached : null;
  }
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    if (onLoad) onLoad();
  };
  img.src = src;
  imageCache.set(src, img);
  return img.complete ? img : null;
}

export function drawBackground(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  background: BackgroundKind,
  view: ViewportTransform
): void {
  const isDark = background === 'black';
  ctx.fillStyle = isDark ? '#0f172a' : '#ffffff';
  ctx.fillRect(0, 0, width, height);

  if (background === 'dot-grid') {
    const spacing = 28 * view.zoom;
    if (spacing >= 6) {
      const offsetX = ((view.panX % spacing) + spacing) % spacing;
      const offsetY = ((view.panY % spacing) + spacing) % spacing;
      ctx.fillStyle = '#cbd5e1';
      const radius = Math.max(1, Math.min(2.2, 1.35 * view.zoom));
      for (let x = offsetX; x < width; x += spacing) {
        for (let y = offsetY; y < height; y += spacing) {
          ctx.beginPath();
          ctx.arc(x, y, radius, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  } else if (background === 'line-page') {
    const lineSpacing = 36 * view.zoom;
    if (lineSpacing >= 8) {
      const offsetY = ((view.panY % lineSpacing) + lineSpacing) % lineSpacing;
      ctx.strokeStyle = '#dbeafe';
      ctx.lineWidth = Math.max(1, view.zoom * 0.9);
      ctx.beginPath();
      for (let y = offsetY; y < height; y += lineSpacing) {
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
      }
      ctx.stroke();

      // Subtle vertical notebook margin line
      const marginWorldX = 96;
      const marginScreenX = marginWorldX * view.zoom + view.panX;
      if (marginScreenX >= 0 && marginScreenX <= width) {
        ctx.strokeStyle = '#fecdd3';
        ctx.lineWidth = Math.max(1, view.zoom);
        ctx.beginPath();
        ctx.moveTo(marginScreenX, 0);
        ctx.lineTo(marginScreenX, height);
        ctx.stroke();
      }
    }
  }
}

function drawStarPolygon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  spikes: number,
  outerRadius: number,
  innerRadius: number
): void {
  let rot = (Math.PI / 2) * 3;
  const step = Math.PI / spikes;
  ctx.beginPath();
  ctx.moveTo(cx, cy - outerRadius);
  for (let i = 0; i < spikes; i++) {
    ctx.lineTo(cx + Math.cos(rot) * outerRadius, cy + Math.sin(rot) * outerRadius);
    rot += step;
    ctx.lineTo(cx + Math.cos(rot) * innerRadius, cy + Math.sin(rot) * innerRadius);
    rot += step;
  }
  ctx.lineTo(cx, cy - outerRadius);
  ctx.closePath();
}

function drawShapeObject(ctx: CanvasRenderingContext2D, obj: ShapeObject): void {
  const { x, y, width, height, shapeType, strokeColor, fillColor, strokeWidth } = obj;
  ctx.save();
  ctx.strokeStyle = strokeColor;
  ctx.fillStyle = fillColor;
  ctx.lineWidth = strokeWidth;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const cx = x + width / 2;
  const cy = y + height / 2;

  switch (shapeType) {
    case 'rectangle': {
      ctx.beginPath();
      ctx.roundRect(x, y, width, height, 6);
      if (fillColor !== 'transparent') ctx.fill();
      ctx.stroke();
      break;
    }
    case 'circle': {
      ctx.beginPath();
      ctx.ellipse(cx, cy, width / 2, height / 2, 0, 0, Math.PI * 2);
      if (fillColor !== 'transparent') ctx.fill();
      ctx.stroke();
      break;
    }
    case 'triangle': {
      ctx.beginPath();
      ctx.moveTo(cx, y);
      ctx.lineTo(x + width, y + height);
      ctx.lineTo(x, y + height);
      ctx.closePath();
      if (fillColor !== 'transparent') ctx.fill();
      ctx.stroke();
      break;
    }
    case 'star': {
      const outer = Math.min(width, height) / 2;
      drawStarPolygon(ctx, cx, cy, 5, outer, outer * 0.44);
      if (fillColor !== 'transparent') ctx.fill();
      ctx.stroke();
      break;
    }
    case 'smiley': {
      const rx = width / 2;
      const ry = height / 2;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      if (fillColor !== 'transparent') ctx.fill();
      ctx.stroke();

      // Eyes
      ctx.fillStyle = strokeColor;
      ctx.beginPath();
      ctx.arc(cx - rx * 0.34, cy - ry * 0.18, Math.max(2.5, Math.min(rx, ry) * 0.1), 0, Math.PI * 2);
      ctx.arc(cx + rx * 0.34, cy - ry * 0.18, Math.max(2.5, Math.min(rx, ry) * 0.1), 0, Math.PI * 2);
      ctx.fill();

      // Smile arc
      ctx.beginPath();
      ctx.ellipse(cx, cy + ry * 0.08, rx * 0.45, ry * 0.36, 0, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
      break;
    }
    case 'arrow': {
      if (obj.pathPoints && obj.pathPoints.length >= 2) {
        const pts = obj.pathPoints;
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length - 1; i++) {
          const midX = (pts[i].x + pts[i + 1].x) / 2;
          const midY = (pts[i].y + pts[i + 1].y) / 2;
          ctx.quadraticCurveTo(pts[i].x, pts[i].y, midX, midY);
        }
        const tip = pts[pts.length - 1];
        ctx.lineTo(tip.x, tip.y);
        ctx.stroke();

        // Arrowhead placed at the exact release tip aligned with the final approach direction
        const angle = computeArrowEndAngle(pts);
        const headLen = Math.max(14, strokeWidth * 4.2);
        const spread = Math.PI / 6;
        ctx.fillStyle = strokeColor;
        ctx.beginPath();
        ctx.moveTo(tip.x, tip.y);
        ctx.lineTo(
          tip.x - headLen * Math.cos(angle - spread),
          tip.y - headLen * Math.sin(angle - spread)
        );
        ctx.lineTo(
          tip.x - headLen * 0.72 * Math.cos(angle),
          tip.y - headLen * 0.72 * Math.sin(angle)
        );
        ctx.lineTo(
          tip.x - headLen * Math.cos(angle + spread),
          tip.y - headLen * Math.sin(angle + spread)
        );
        ctx.closePath();
        ctx.fill();
        break;
      }

      const shaftH = height * 0.38;
      const headW = width * 0.38;
      const shaftEnd = x + width - headW;
      ctx.beginPath();
      ctx.moveTo(x, cy - shaftH / 2);
      ctx.lineTo(shaftEnd, cy - shaftH / 2);
      ctx.lineTo(shaftEnd, y);
      ctx.lineTo(x + width, cy);
      ctx.lineTo(shaftEnd, y + height);
      ctx.lineTo(shaftEnd, cy + shaftH / 2);
      ctx.lineTo(x, cy + shaftH / 2);
      ctx.closePath();
      if (fillColor !== 'transparent') ctx.fill();
      ctx.stroke();
      break;
    }
  }
  ctx.restore();
}

function drawLineObject(ctx: CanvasRenderingContext2D, obj: LineObject): void {
  const { x1, y1, x2, y2, lineType, strokeColor, strokeWidth } = obj;
  ctx.save();
  ctx.strokeStyle = strokeColor;
  ctx.fillStyle = strokeColor;
  ctx.lineWidth = strokeWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (lineType === 'dotted') {
    ctx.setLineDash([strokeWidth * 0.5, strokeWidth * 2.4]);
  } else if (lineType === 'dashed') {
    ctx.setLineDash([strokeWidth * 3.2, strokeWidth * 2.2]);
  }

  if (lineType === 'wavy') {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len > 1) {
      const angle = Math.atan2(dy, dx);
      ctx.translate(x1, y1);
      ctx.rotate(angle);
      const wavelength = 24;
      const amplitude = 8;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      for (let t = 0; t <= len; t += 3) {
        const yWave = Math.sin((t / wavelength) * Math.PI * 2) * amplitude;
        ctx.lineTo(t, yWave);
      }
      ctx.stroke();
    }
  } else {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  if (lineType === 'arrow') {
    ctx.setLineDash([]);
    const angle = Math.atan2(y2 - y1, x2 - x1);
    const headLen = Math.max(12, strokeWidth * 3.5);
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(
      x2 - headLen * Math.cos(angle - Math.PI / 6),
      y2 - headLen * Math.sin(angle - Math.PI / 6)
    );
    ctx.moveTo(x2, y2);
    ctx.lineTo(
      x2 - headLen * Math.cos(angle + Math.PI / 6),
      y2 - headLen * Math.sin(angle + Math.PI / 6)
    );
    ctx.stroke();
  }

  ctx.restore();
}

function drawGraphObject(
  ctx: CanvasRenderingContext2D,
  obj: GraphObject,
  boardDark: boolean
): void {
  const { x, y, width, height, graphType, gridDensity } = obj;
  ctx.save();

  const isDark = obj.darkTheme ?? boardDark;
  const bg = isDark ? 'rgba(15, 23, 42, 0.92)' : 'rgba(255, 255, 255, 0.94)';
  const border = isDark ? '#334155' : '#cbd5e1';
  const axisColor = isDark ? '#e2e8f0' : '#0f172a';
  const gridColor = isDark ? 'rgba(148, 163, 184, 0.22)' : '#e2e8f0';
  const majorGridColor = isDark ? 'rgba(148, 163, 184, 0.42)' : '#cbd5e1';
  const textColor = isDark ? '#cbd5e1' : '#334155';

  // Card backing so graph is clean & writable over any background
  ctx.fillStyle = bg;
  ctx.strokeStyle = border;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, 8);
  ctx.fill();
  ctx.stroke();

  const hasTitle = Boolean(obj.title && obj.title.trim().length > 0);
  const titleOffset = hasTitle ? 24 : 0;

  if (hasTitle && obj.title) {
    ctx.fillStyle = axisColor;
    ctx.font = '700 13px "Plus Jakarta Sans", "Noto Sans Bengali", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(obj.title.trim(), x + width / 2, y + 10, width - 24);
  }

  const pad = 36;
  const innerX = x + pad + 4;
  const innerY = y + pad * 0.85 + titleOffset;
  const innerW = Math.max(40, width - pad * 1.75);
  const innerH = Math.max(40, height - pad * 1.7 - titleOffset);

  ctx.font = '600 11px "JetBrains Mono", monospace';
  ctx.fillStyle = textColor;

  if (graphType === 'grid') {
    const step = Math.max(12, Math.min(64, gridDensity || 24));
    ctx.save();
    ctx.beginPath();
    ctx.rect(x + 8, y + 8, width - 16, height - 16);
    ctx.clip();

    let col = 0;
    for (let gx = x + 8; gx <= x + width - 8; gx += step) {
      ctx.strokeStyle = col % 5 === 0 ? majorGridColor : gridColor;
      ctx.lineWidth = col % 5 === 0 ? 1.2 : 0.75;
      ctx.beginPath();
      ctx.moveTo(gx, y + 8);
      ctx.lineTo(gx, y + height - 8);
      ctx.stroke();
      col++;
    }
    let row = 0;
    for (let gy = y + 8; gy <= y + height - 8; gy += step) {
      ctx.strokeStyle = row % 5 === 0 ? majorGridColor : gridColor;
      ctx.lineWidth = row % 5 === 0 ? 1.2 : 0.75;
      ctx.beginPath();
      ctx.moveTo(x + 8, gy);
      ctx.lineTo(x + width - 8, gy);
      ctx.stroke();
      row++;
    }
    ctx.restore();
    ctx.restore();
    return;
  }

  if (graphType === 'xy-axis') {
    const hasCustomXY =
      obj.xyXMin !== undefined ||
      obj.xyXMax !== undefined ||
      obj.xyXStep !== undefined ||
      obj.xyYMin !== undefined ||
      obj.xyYMax !== undefined ||
      obj.xyYStep !== undefined;

    const plotLeft = x + 22;
    const plotRight = x + width - 22;
    const plotTop = y + 20 + titleOffset;
    const plotBottom = y + height - 20;
    const plotW = Math.max(40, plotRight - plotLeft);
    const plotH = Math.max(40, plotBottom - plotTop);

    const xAxisInfo = hasCustomXY
      ? computeXYTicks(obj.xyXMin, obj.xyXMax, obj.xyXStep)
      : { min: -5, max: 5, step: 1, ticks: [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5] };
    const yAxisInfo = hasCustomXY
      ? computeXYTicks(obj.xyYMin, obj.xyYMax, obj.xyYStep)
      : { min: -5, max: 5, step: 1, ticks: [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5] };

    const mapX = (vx: number) =>
      plotLeft + ((vx - xAxisInfo.min) / Math.max(1e-6, xAxisInfo.max - xAxisInfo.min)) * plotW;
    const mapY = (vy: number) =>
      plotBottom - ((vy - yAxisInfo.min) / Math.max(1e-6, yAxisInfo.max - yAxisInfo.min)) * plotH;

    // Position axes at 0 if 0 lies in range, otherwise clamp to plot edge
    const originX = Math.max(plotLeft, Math.min(plotRight, mapX(0)));
    const originY = Math.max(plotTop, Math.min(plotBottom, mapY(0)));

    // Subtle coordinate grid aligned to ticks
    ctx.strokeStyle = gridColor;
    ctx.lineWidth = 0.85;
    for (const txVal of xAxisInfo.ticks) {
      const gx = mapX(txVal);
      ctx.beginPath();
      ctx.moveTo(gx, plotTop);
      ctx.lineTo(gx, plotBottom);
      ctx.stroke();
    }
    for (const tyVal of yAxisInfo.ticks) {
      const gy = mapY(tyVal);
      ctx.beginPath();
      ctx.moveTo(plotLeft, gy);
      ctx.lineTo(plotRight, gy);
      ctx.stroke();
    }

    // X and Y axes with arrow tips
    ctx.strokeStyle = axisColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(plotLeft - 4, originY);
    ctx.lineTo(plotRight + 4, originY);
    ctx.moveTo(originX, plotBottom + 4);
    ctx.lineTo(originX, plotTop - 4);
    ctx.stroke();

    // Arrowheads
    const ah = 7;
    ctx.beginPath();
    ctx.moveTo(plotRight + 4, originY);
    ctx.lineTo(plotRight + 4 - ah, originY - ah * 0.6);
    ctx.moveTo(plotRight + 4, originY);
    ctx.lineTo(plotRight + 4 - ah, originY + ah * 0.6);

    ctx.moveTo(plotLeft - 4, originY);
    ctx.lineTo(plotLeft - 4 + ah, originY - ah * 0.6);
    ctx.moveTo(plotLeft - 4, originY);
    ctx.lineTo(plotLeft - 4 + ah, originY + ah * 0.6);

    ctx.moveTo(originX, plotTop - 4);
    ctx.lineTo(originX - ah * 0.6, plotTop - 4 + ah);
    ctx.moveTo(originX, plotTop - 4);
    ctx.lineTo(originX + ah * 0.6, plotTop - 4 + ah);

    ctx.moveTo(originX, plotBottom + 4);
    ctx.lineTo(originX - ah * 0.6, plotBottom + 4 - ah);
    ctx.moveTo(originX, plotBottom + 4);
    ctx.lineTo(originX + ah * 0.6, plotBottom + 4 - ah);
    ctx.stroke();

    // Axis ticks & labels
    ctx.fillStyle = textColor;
    ctx.font = '600 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (const val of xAxisInfo.ticks) {
      if (Math.abs(val) < 1e-9) continue;
      const tx = mapX(val);
      if (tx > plotLeft + 8 && tx < plotRight - 8) {
        ctx.beginPath();
        ctx.moveTo(tx, originY - 3);
        ctx.lineTo(tx, originY + 3);
        ctx.stroke();
        const labelY = originY + 18 <= plotBottom ? originY + 5 : originY - 14;
        ctx.fillText(formatTickNumber(val), tx, labelY);
      }
    }

    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (const val of yAxisInfo.ticks) {
      if (Math.abs(val) < 1e-9) continue;
      const ty = mapY(val);
      if (ty > plotTop + 8 && ty < plotBottom - 8) {
        ctx.beginPath();
        ctx.moveTo(originX - 3, ty);
        ctx.lineTo(originX + 3, ty);
        ctx.stroke();
        const labelX = originX - 24 >= plotLeft ? originX - 6 : originX + 24;
        ctx.textAlign = originX - 24 >= plotLeft ? 'right' : 'left';
        ctx.fillText(formatTickNumber(val), labelX, ty);
      }
    }
    if (xAxisInfo.min <= 0 && xAxisInfo.max >= 0 && yAxisInfo.min <= 0 && yAxisInfo.max >= 0) {
      ctx.textAlign = 'right';
      ctx.fillText('O', originX - 6, originY + 10);
    }
    ctx.font = '700 12px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('X', plotRight + 2, originY - 14);
    ctx.fillText('Y', originX + 10, plotTop - 2);
  } else if (graphType === 'bar') {
    const values = obj.barValues ?? [40, 75, 55, 90, 65];
    const labels = obj.barLabels ?? ['A', 'B', 'C', 'D', 'E'];
    const axis = computeAxisTicks(values, obj.yMin, obj.yMax, obj.yStep);
    const valSpan = Math.max(1e-6, axis.max - axis.min);

    // Horizontal gridlines from computed ticks
    ctx.strokeStyle = gridColor;
    ctx.lineWidth = 1;
    for (const tickVal of axis.ticks) {
      const ratio = (tickVal - axis.min) / valSpan;
      const gy = innerY + innerH - ratio * innerH;
      ctx.beginPath();
      ctx.moveTo(innerX, gy);
      ctx.lineTo(innerX + innerW, gy);
      ctx.stroke();

      ctx.fillStyle = textColor;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(formatTickNumber(tickVal), innerX - 6, gy);
    }

    // Bars
    const count = Math.max(1, values.length);
    const slotW = innerW / count;
    const barW = Math.max(10, slotW * 0.56);
    const barColors = obj.barColors ?? ['#2563EB', '#0EA5E9', '#16A34A', '#EA580C', '#9333EA'];
    values.forEach((v, idx) => {
      const clampedRatio = Math.max(0, Math.min(1, (v - axis.min) / valSpan));
      const h = clampedRatio * innerH;
      const bx = innerX + idx * slotW + (slotW - barW) / 2;
      const by = innerY + innerH - h;
      ctx.fillStyle = barColors[idx % barColors.length];
      ctx.beginPath();
      ctx.roundRect(bx, by, barW, h, [4, 4, 0, 0]);
      ctx.fill();

      ctx.fillStyle = textColor;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(labels[idx] ?? String(idx + 1), bx + barW / 2, innerY + innerH + 6, slotW - 2);
    });

    // Axes
    ctx.strokeStyle = axisColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(innerX, innerY - 6);
    ctx.lineTo(innerX, innerY + innerH);
    ctx.lineTo(innerX + innerW + 8, innerY + innerH);
    ctx.stroke();
  } else if (graphType === 'line') {
    const values = obj.lineValues ?? [25, 48, 38, 72, 60, 88];
    const labels = obj.lineLabels;
    const axis = computeAxisTicks(values, obj.yMin, obj.yMax, obj.yStep);
    const valSpan = Math.max(1e-6, axis.max - axis.min);

    // Gridlines from computed ticks
    ctx.strokeStyle = gridColor;
    ctx.lineWidth = 1;
    for (const tickVal of axis.ticks) {
      const ratio = (tickVal - axis.min) / valSpan;
      const gy = innerY + innerH - ratio * innerH;
      ctx.beginPath();
      ctx.moveTo(innerX, gy);
      ctx.lineTo(innerX + innerW, gy);
      ctx.stroke();

      ctx.fillStyle = textColor;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(formatTickNumber(tickVal), innerX - 6, gy);
    }

    // Plot points & polyline
    const stepX = values.length > 1 ? innerW / (values.length - 1) : 0;
    const pts: Point[] = values.map((v, idx) => {
      const clampedRatio = Math.max(0, Math.min(1, (v - axis.min) / valSpan));
      return {
        x: values.length === 1 ? innerX + innerW / 2 : innerX + idx * stepX,
        y: innerY + innerH - clampedRatio * innerH,
      };
    });

    if (pts.length > 0) {
      ctx.strokeStyle = '#2563EB';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      pts.forEach((p, idx) => {
        if (idx === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.stroke();

      pts.forEach((p, idx) => {
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#2563EB';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = textColor;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText(labels?.[idx] || `T${idx + 1}`, p.x, innerY + innerH + 6);
      });
    }

    // Axes
    ctx.strokeStyle = axisColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(innerX, innerY - 6);
    ctx.lineTo(innerX, innerY + innerH);
    ctx.lineTo(innerX + innerW + 8, innerY + innerH);
    ctx.stroke();
  } else if (graphType === 'pie') {
    const rawValues = obj.pieValues ?? [35, 25, 25, 15];
    const slices = computePieSlices(rawValues, obj.pieLabels, obj.pieColors);
    const total = slices.reduce((a, b) => a + b.value, 0) || 1;
    const hasCustomTextLabels = Boolean(
      obj.pieLabels?.some((lbl) => lbl && !/^\d+(\.\d+)?%$/.test(lbl.trim()))
    );

    const legendHeight = hasCustomTextLabels ? 28 : 0;
    const availH = height - titleOffset - legendHeight;
    const cx = x + width / 2;
    const cy = y + titleOffset + availH / 2;
    const radius = Math.max(22, Math.min(width, availH) * 0.36);

    let startAngle = -Math.PI / 2;
    slices.forEach((slice) => {
      const sliceAngle = (slice.value / total) * Math.PI * 2;
      ctx.fillStyle = slice.color;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, radius, startAngle, startAngle + sliceAngle);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = isDark ? '#0f172a' : '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();

      if (sliceAngle >= 0.34) {
        const midAngle = startAngle + sliceAngle / 2;
        const lx = cx + Math.cos(midAngle) * (radius * 0.64);
        const ly = cy + Math.sin(midAngle) * (radius * 0.64);
        ctx.fillStyle = '#ffffff';
        ctx.font = '700 11px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(
          hasCustomTextLabels ? `${slice.percent}%` : slice.displayText,
          lx,
          ly
        );
      }

      startAngle += sliceAngle;
    });

    if (hasCustomTextLabels && slices.length > 0) {
      ctx.font = '600 10px "Plus Jakarta Sans", "Noto Sans Bengali", sans-serif';
      const itemGap = 10;
      const swatch = 8;
      const items = slices.map((s) => `${s.label} (${formatTickNumber(s.value)} · ${s.percent}%)`);
      const widths = items.map((t) => swatch + 5 + ctx.measureText(t).width);
      const totalLegendW = widths.reduce((a, b) => a + b, 0) + itemGap * Math.max(0, items.length - 1);
      const maxRowW = width - 24;

      if (totalLegendW <= maxRowW) {
        let curX = x + (width - totalLegendW) / 2;
        const ly = y + height - 18;
        slices.forEach((s, idx) => {
          ctx.fillStyle = s.color;
          ctx.fillRect(curX, ly - 4, swatch, swatch);
          ctx.fillStyle = textColor;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(items[idx], curX + swatch + 4, ly);
          curX += widths[idx] + itemGap;
        });
      } else {
        // Wrap legend neatly in 2 columns if many slices
        const cols = Math.min(3, slices.length);
        const colW = (width - 28) / cols;
        slices.slice(0, 6).forEach((s, idx) => {
          const row = Math.floor(idx / cols);
          const col = idx % cols;
          const curX = x + 14 + col * colW;
          const ly = y + height - 24 + row * 12;
          ctx.fillStyle = s.color;
          ctx.fillRect(curX, ly - 3.5, 7, 7);
          ctx.fillStyle = textColor;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(`${s.label}: ${s.percent}%`, curX + 10, ly, colW - 12);
        });
      }
    }
  }

  ctx.restore();
}

export function renderGraphPreview(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  obj: GraphObject,
  boardDark = false
): void {
  ctx.clearRect(0, 0, width, height);
  const pad = 6;
  const scale = Math.min(
    (width - pad * 2) / Math.max(1, obj.width),
    (height - pad * 2) / Math.max(1, obj.height)
  );
  const offsetX = (width - obj.width * scale) / 2 - obj.x * scale;
  const offsetY = (height - obj.height * scale) / 2 - obj.y * scale;
  ctx.save();
  ctx.translate(offsetX, offsetY);
  ctx.scale(scale, scale);
  drawGraphObject(ctx, obj, boardDark);
  ctx.restore();
}

export function drawBoardObject(
  ctx: CanvasRenderingContext2D,
  obj: BoardObject,
  boardDark: boolean,
  onImageLoad?: () => void
): void {
  const shouldRotate = isBoxedObject(obj) && Boolean(obj.rotation);
  if (shouldRotate) {
    const cx = obj.x + obj.width / 2;
    const cy = obj.y + obj.height / 2;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(obj.rotation!);
    ctx.translate(-cx, -cy);
  }

  switch (obj.kind) {
    case 'shape':
      drawShapeObject(ctx, obj);
      break;
    case 'line':
      drawLineObject(ctx, obj);
      break;
    case 'graph':
      drawGraphObject(ctx, obj, boardDark);
      break;
    case 'text': {
      ctx.save();
      const layout = measureTextBox(obj.text, obj.fontSize, obj.width);
      ctx.fillStyle = obj.color;
      ctx.font = getTextFontString(obj.fontSize);
      ctx.textBaseline = 'top';
      ctx.textAlign = 'left';
      layout.lines.forEach((line, idx) => {
        ctx.fillText(
          line,
          obj.x + layout.padX,
          obj.y + layout.padY + idx * layout.lineHeight
        );
      });
      ctx.restore();
      break;
    }
    case 'emoji': {
      ctx.save();
      const size = Math.min(obj.width, obj.height) * 0.85;
      ctx.font = `${size}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(obj.emoji, obj.x + obj.width / 2, obj.y + obj.height / 2);
      ctx.restore();
      break;
    }
    case 'image': {
      const img = getCachedImage(obj.src, onImageLoad);
      if (img) {
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(obj.x, obj.y, obj.width, obj.height, 4);
        ctx.clip();
        ctx.drawImage(img, obj.x, obj.y, obj.width, obj.height);
        ctx.restore();
      } else {
        ctx.save();
        ctx.fillStyle = '#f1f5f9';
        ctx.strokeStyle = '#cbd5e1';
        ctx.fillRect(obj.x, obj.y, obj.width, obj.height);
        ctx.strokeRect(obj.x, obj.y, obj.width, obj.height);
        ctx.restore();
      }
      break;
    }
  }

  if (shouldRotate) {
    ctx.restore();
  }
}

function drawSmoothPath(ctx: CanvasRenderingContext2D, points: Point[]): void {
  if (points.length === 0) return;
  if (points.length === 1) {
    ctx.beginPath();
    ctx.arc(points[0].x, points[0].y, Math.max(1, ctx.lineWidth / 2), 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length - 1; i++) {
    const midX = (points[i].x + points[i + 1].x) / 2;
    const midY = (points[i].y + points[i + 1].y) / 2;
    ctx.quadraticCurveTo(points[i].x, points[i].y, midX, midY);
  }
  const last = points[points.length - 1];
  ctx.lineTo(last.x, last.y);
  ctx.stroke();
}

export function drawStroke(
  ctx: CanvasRenderingContext2D,
  stroke: Stroke,
  extraAlpha = 1
): void {
  const pts = stroke.points;
  if (pts.length === 0) return;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const baseAlpha = Math.max(0.05, Math.min(1, stroke.opacity)) * extraAlpha;

  switch (stroke.penType) {
    case 'pen': {
      ctx.globalAlpha = baseAlpha;
      ctx.strokeStyle = stroke.color;
      ctx.fillStyle = stroke.color;
      ctx.lineWidth = stroke.size;
      drawSmoothPath(ctx, pts);
      break;
    }
    case 'highlighter': {
      ctx.globalAlpha = baseAlpha * 0.36;
      ctx.strokeStyle = stroke.color;
      ctx.fillStyle = stroke.color;
      ctx.lineWidth = Math.max(12, stroke.size * 2.4);
      ctx.lineCap = 'square';
      drawSmoothPath(ctx, pts);
      break;
    }
    case 'marker': {
      ctx.globalAlpha = baseAlpha;
      ctx.strokeStyle = stroke.color;
      ctx.fillStyle = stroke.color;
      ctx.lineWidth = Math.max(6, stroke.size * 1.75);
      drawSmoothPath(ctx, pts);
      break;
    }
    case 'magic': {
      // Dynamic multi-hue luminous magic stroke with glowing halo & sparkles
      ctx.globalAlpha = baseAlpha;
      const width = Math.max(4, stroke.size * 1.25);

      // Outer glow pass
      ctx.save();
      ctx.shadowColor = stroke.color;
      ctx.shadowBlur = Math.max(10, width * 1.8);
      ctx.strokeStyle = stroke.color;
      ctx.lineWidth = width * 1.35;
      drawSmoothPath(ctx, pts);
      ctx.restore();

      // Multi-color segmented magic ribbon
      if (pts.length > 1) {
        for (let i = 0; i < pts.length - 1; i++) {
          const hue = (i * 14 + (stroke.createdAt % 360)) % 360;
          ctx.strokeStyle = `hsl(${hue}, 92%, 58%)`;
          ctx.lineWidth = width * 0.85;
          ctx.beginPath();
          ctx.moveTo(pts[i].x, pts[i].y);
          ctx.lineTo(pts[i + 1].x, pts[i + 1].y);
          ctx.stroke();

          // Subtle magic sparkle dot every few points
          if (i % 6 === 0) {
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(pts[i].x, pts[i].y, Math.max(1.2, width * 0.22), 0, Math.PI * 2);
            ctx.fill();
          }
        }
      } else {
        ctx.fillStyle = stroke.color;
        ctx.beginPath();
        ctx.arc(pts[0].x, pts[0].y, width / 2, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'star': {
      // Draws crisp stars evenly spaced along the stroke path
      ctx.globalAlpha = baseAlpha;
      ctx.fillStyle = stroke.color;
      ctx.strokeStyle = stroke.color;
      const starRadius = Math.max(5, stroke.size * 1.35);
      const spacing = starRadius * 2.3;

      let lastStarPt = pts[0];
      drawStarPolygon(ctx, lastStarPt.x, lastStarPt.y, 5, starRadius, starRadius * 0.45);
      ctx.fill();

      for (let i = 1; i < pts.length; i++) {
        const d = Math.hypot(pts[i].x - lastStarPt.x, pts[i].y - lastStarPt.y);
        if (d >= spacing) {
          drawStarPolygon(ctx, pts[i].x, pts[i].y, 5, starRadius, starRadius * 0.45);
          ctx.fill();
          lastStarPt = pts[i];
        }
      }
      break;
    }
    case 'laser': {
      // Bright glowing red/crimson laser pointer stroke with crisp white core
      const laserColor = stroke.color === '#111827' ? '#ef4444' : stroke.color;
      ctx.globalAlpha = baseAlpha;
      ctx.shadowColor = laserColor;
      ctx.shadowBlur = 16;
      ctx.strokeStyle = laserColor;
      ctx.lineWidth = Math.max(5, stroke.size * 1.3);
      drawSmoothPath(ctx, pts);

      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(2, stroke.size * 0.45);
      drawSmoothPath(ctx, pts);
      break;
    }
  }

  ctx.restore();
}

export function drawSelectionOverlay(
  ctx: CanvasRenderingContext2D,
  page: BoardPage,
  selection: SelectionState,
  view: ViewportTransform,
  activeRotationDeg?: number | null
): SelectionFrame | null {
  const frame = getSelectionFrame(
    page.objects,
    page.strokes,
    selection.objectIds,
    selection.strokeIds
  );
  if (!frame) return null;

  const { box, center, rotation } = frame;
  const rotHandleWorld = getRotationHandlePosition(frame, view.zoom);
  const stemOffset = 28 / Math.max(0.25, view.zoom);

  ctx.save();
  if (rotation) {
    ctx.translate(center.x, center.y);
    ctx.rotate(rotation);
    ctx.translate(-center.x, -center.y);
  }

  ctx.strokeStyle = '#2563eb';
  ctx.lineWidth = 1.75 / view.zoom;
  ctx.setLineDash([6 / view.zoom, 4 / view.zoom]);
  ctx.strokeRect(box.x, box.y, box.width, box.height);
  ctx.setLineDash([]);

  // Stem line connecting top-center of box to circular rotation handle
  const topCenterX = box.x + box.width / 2;
  const topCenterY = box.y;
  const handleY = topCenterY - stemOffset;
  ctx.beginPath();
  ctx.moveTo(topCenterX, topCenterY);
  ctx.lineTo(topCenterX, handleY);
  ctx.stroke();

  // 8 resize handles
  const handleSize = 10 / view.zoom;
  const handles = [
    { x: box.x, y: box.y },
    { x: box.x + box.width / 2, y: box.y },
    { x: box.x + box.width, y: box.y },
    { x: box.x + box.width, y: box.y + box.height / 2 },
    { x: box.x + box.width, y: box.y + box.height },
    { x: box.x + box.width / 2, y: box.y + box.height },
    { x: box.x, y: box.y + box.height },
    { x: box.x, y: box.y + box.height / 2 },
  ];

  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#2563eb';
  ctx.lineWidth = 1.75 / view.zoom;
  for (const h of handles) {
    ctx.beginPath();
    ctx.rect(h.x - handleSize / 2, h.y - handleSize / 2, handleSize, handleSize);
    ctx.fill();
    ctx.stroke();
  }

  // Circular rotation handle
  const rotRadius = 9 / view.zoom;
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#2563eb';
  ctx.lineWidth = 1.75 / view.zoom;
  ctx.beginPath();
  ctx.arc(topCenterX, handleY, rotRadius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Curved arrow glyph inside rotation handle
  const innerR = 4.2 / view.zoom;
  ctx.beginPath();
  ctx.arc(topCenterX, handleY, innerR, -Math.PI * 0.75, Math.PI * 0.45);
  ctx.stroke();

  ctx.restore();

  // Live angle readout badge while dragging the rotation handle
  if (activeRotationDeg !== null && activeRotationDeg !== undefined) {
    ctx.save();
    const label = `${activeRotationDeg}°`;
    const fontPx = 12 / view.zoom;
    ctx.font = `600 ${fontPx}px "JetBrains Mono", monospace`;
    const textW = ctx.measureText(label).width;
    const padX = 8 / view.zoom;
    const padY = 4 / view.zoom;
    const badgeW = textW + padX * 2;
    const badgeH = fontPx + padY * 2;
    const bx = rotHandleWorld.x + 16 / view.zoom;
    const by = rotHandleWorld.y - badgeH / 2;

    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(bx, by, badgeW, badgeH, 6 / view.zoom);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, bx + badgeW / 2, by + badgeH / 2);
    ctx.restore();
  }

  return frame;
}

/**
 * Full scene renderer:
 * Layer 1: Background
 * Layer 2: Optional Ruler / Grid Guide
 * Layer 3: Objects (Graphs, Images, Shapes, Lines, Emojis, Text)
 * Layer 4: Permanent Freehand Strokes (ALWAYS ON TOP of all objects!)
 * Layer 5: Active Stroke + Ephemeral Laser Strokes + Selection Box
 */
export function renderPageScene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  page: BoardPage,
  view: ViewportTransform,
  options?: {
    activeStroke?: Stroke | null;
    laserStrokes?: LaserStroke[];
    selection?: SelectionState;
    activeRotationDeg?: number | null;
    marqueeRect?: Rect | null;
    eraseRect?: Rect | null;
    lassoPoints?: Point[];
    previewLine?: LineObject | null;
    previewShape?: ShapeObject | null;
    rulerGuideEnabled?: boolean;
    onImageLoad?: () => void;
    now?: number;
  }
): void {
  const boardDark = page.background === 'black';
  drawBackground(ctx, width, height, page.background, view);

  ctx.save();
  ctx.translate(view.panX, view.panY);
  ctx.scale(view.zoom, view.zoom);

  // Layer 2: Optional future-hook Ruler / Grid guide
  if (options?.rulerGuideEnabled) {
    ctx.save();
    ctx.strokeStyle = boardDark ? 'rgba(56, 189, 248, 0.25)' : 'rgba(37, 99, 235, 0.16)';
    ctx.lineWidth = 1 / view.zoom;
    const step = 40;
    const minX = Math.floor(-view.panX / view.zoom / step) * step;
    const maxX = minX + width / view.zoom + step * 2;
    const minY = Math.floor(-view.panY / view.zoom / step) * step;
    const maxY = minY + height / view.zoom + step * 2;
    ctx.beginPath();
    for (let x = minX; x <= maxX; x += step) {
      ctx.moveTo(x, minY);
      ctx.lineTo(x, maxY);
    }
    for (let y = minY; y <= maxY; y += step) {
      ctx.moveTo(minX, y);
      ctx.lineTo(maxX, y);
    }
    ctx.stroke();
    ctx.restore();
  }

  // Layer 3: Inserted Objects (Graphs, Images, Shapes, Lines, Emojis, Text)
  for (const obj of page.objects) {
    drawBoardObject(ctx, obj, boardDark, options?.onImageLoad);
  }

  if (options?.previewLine) {
    drawLineObject(ctx, options.previewLine);
  }

  if (options?.previewShape) {
    drawShapeObject(ctx, options.previewShape);
  }

  // Layer 4: Freehand Pen Strokes (ALWAYS ON TOP of inserted objects!)
  for (const stroke of page.strokes) {
    drawStroke(ctx, stroke, 1);
  }

  if (options?.activeStroke) {
    drawStroke(ctx, options.activeStroke, 1);
  }

  // Ephemeral Laser Strokes
  if (options?.laserStrokes && options.laserStrokes.length > 0) {
    const now = options.now ?? Date.now();
    for (const ls of options.laserStrokes) {
      const remaining = Math.max(0, ls.expiresAt - now);
      if (remaining > 0) {
        const fadeAlpha = Math.min(1, remaining / 1200);
        drawStroke(ctx, ls, fadeAlpha);
      }
    }
  }

  // Selection Bounding Box
  if (
    options?.selection &&
    (options.selection.objectIds.length > 0 || options.selection.strokeIds.length > 0)
  ) {
    drawSelectionOverlay(
      ctx,
      page,
      options.selection,
      view,
      options.activeRotationDeg
    );
  }

  // Rectangular Select Marquee
  if (options?.marqueeRect) {
    const r = options.marqueeRect;
    ctx.save();
    ctx.fillStyle = 'rgba(37, 99, 235, 0.1)';
    ctx.strokeStyle = '#2563eb';
    ctx.lineWidth = 1.5 / view.zoom;
    ctx.setLineDash([5 / view.zoom, 4 / view.zoom]);
    ctx.fillRect(r.x, r.y, r.width, r.height);
    ctx.strokeRect(r.x, r.y, r.width, r.height);
    ctx.restore();
  }

  // Erase Selected Area Rectangle
  if (options?.eraseRect) {
    const r = options.eraseRect;
    ctx.save();
    ctx.fillStyle = 'rgba(220, 38, 38, 0.12)';
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 1.75 / view.zoom;
    ctx.setLineDash([6 / view.zoom, 4 / view.zoom]);
    ctx.fillRect(r.x, r.y, r.width, r.height);
    ctx.strokeRect(r.x, r.y, r.width, r.height);
    ctx.restore();
  }

  // Lasso Selection Polygon
  if (options?.lassoPoints && options.lassoPoints.length > 1) {
    ctx.save();
    ctx.fillStyle = 'rgba(37, 99, 235, 0.08)';
    ctx.strokeStyle = '#2563eb';
    ctx.lineWidth = 1.5 / view.zoom;
    ctx.setLineDash([5 / view.zoom, 4 / view.zoom]);
    ctx.beginPath();
    ctx.moveTo(options.lassoPoints[0].x, options.lassoPoints[0].y);
    for (let i = 1; i < options.lassoPoints.length; i++) {
      ctx.lineTo(options.lassoPoints[i].x, options.lassoPoints[i].y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

export function renderPageThumbnailDataUrl(page: BoardPage, width = 160, height = 104): string {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Fit world viewport around (0..1280, 0..800) proportionally
  const scale = Math.min(width / 1200, height / 780);
  renderPageScene(ctx, width, height, page, {
    panX: 0,
    panY: 0,
    zoom: scale,
  });
  return canvas.toDataURL('image/png');
}
