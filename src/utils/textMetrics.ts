import type { Rect, TextObject } from '../types/board';

export type TextMeasureFn = (text: string, fontSize: number) => number;

export function getTextFontString(fontSize: number): string {
  return `600 ${fontSize}px "Plus Jakarta Sans", "Noto Sans Bengali", sans-serif`;
}

export function getTextPadding(fontSize: number): { padX: number; padY: number; lineHeight: number } {
  return {
    padX: Math.max(8, Math.round(fontSize * 0.22)),
    padY: Math.max(6, Math.round(fontSize * 0.18)),
    lineHeight: fontSize * 1.28,
  };
}

let cachedMeasureCtx: CanvasRenderingContext2D | null = null;

function getBrowserMeasureCtx(): CanvasRenderingContext2D | null {
  if (cachedMeasureCtx) return cachedMeasureCtx;
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  cachedMeasureCtx = canvas.getContext('2d');
  return cachedMeasureCtx;
}

export const defaultMeasureTextWidth: TextMeasureFn = (text: string, fontSize: number): number => {
  const ctx = getBrowserMeasureCtx();
  if (ctx) {
    ctx.font = getTextFontString(fontSize);
    const metrics = ctx.measureText(text);
    const bboxWidth =
      (metrics.actualBoundingBoxLeft ?? 0) + (metrics.actualBoundingBoxRight ?? 0);
    return Math.max(metrics.width, bboxWidth);
  }
  // Deterministic fallback for headless Node unit tests
  let width = 0;
  for (const ch of text) {
    if (ch === ' ') width += fontSize * 0.32;
    else if (/[ilI.,:;!|']/.test(ch)) width += fontSize * 0.34;
    else if (/[mwMW@]/.test(ch)) width += fontSize * 0.92;
    else if (/[A-Z]/.test(ch)) width += fontSize * 0.72;
    else width += fontSize * 0.62;
  }
  return width;
};

/**
 * Splits `text` into lines that fit within `maxContentWidth` (if provided and finite),
 * preserving explicit newlines and wrapping long words cleanly by characters only when a single word exceeds `maxContentWidth`.
 */
export function layoutTextLines(
  text: string,
  fontSize: number,
  maxContentWidth?: number,
  measureWidth: TextMeasureFn = defaultMeasureTextWidth
): { lines: string[]; maxLineWidth: number } {
  const rawParagraphs = text.split('\n');
  const hasLimit =
    typeof maxContentWidth === 'number' &&
    Number.isFinite(maxContentWidth) &&
    maxContentWidth > 0;

  if (!hasLimit) {
    let maxLineWidth = 0;
    for (const line of rawParagraphs) {
      const w = measureWidth(line, fontSize);
      if (w > maxLineWidth) maxLineWidth = w;
    }
    return { lines: rawParagraphs, maxLineWidth };
  }

  const lines: string[] = [];
  let maxLineWidth = 0;

  const pushLine = (line: string) => {
    lines.push(line);
    const w = measureWidth(line, fontSize);
    if (w > maxLineWidth) maxLineWidth = w;
  };

  for (const paragraph of rawParagraphs) {
    if (paragraph.length === 0) {
      pushLine('');
      continue;
    }

    const words = paragraph.split(/(\s+)/);
    let current = '';

    for (const token of words) {
      if (token.length === 0) continue;
      const isWhitespace = /^\s+$/.test(token);
      if (current.length === 0 && isWhitespace) {
        continue;
      }
      const candidate = current + token;
      if (measureWidth(candidate, fontSize) <= maxContentWidth + 0.5) {
        current = candidate;
      } else if (current.length > 0) {
        pushLine(current.trimEnd());
        current = isWhitespace ? '' : token;
        // If single non-whitespace word still exceeds maxContentWidth, break by character
        if (current.length > 0 && measureWidth(current, fontSize) > maxContentWidth + 0.5) {
          let chunk = '';
          for (const ch of current) {
            if (chunk.length > 0 && measureWidth(chunk + ch, fontSize) > maxContentWidth + 0.5) {
              pushLine(chunk);
              chunk = ch;
            } else {
              chunk += ch;
            }
          }
          current = chunk;
        }
      } else {
        // Single long word on an empty line
        let chunk = '';
        for (const ch of token) {
          if (chunk.length > 0 && measureWidth(chunk + ch, fontSize) > maxContentWidth + 0.5) {
            pushLine(chunk);
            chunk = ch;
          } else {
            chunk += ch;
          }
        }
        current = chunk;
      }
    }

    if (current.length > 0) {
      pushLine(current.trimEnd());
    }
  }

  if (lines.length === 0) {
    lines.push('');
  }

  return { lines, maxLineWidth };
}

export function measureTextBox(
  text: string,
  fontSize: number,
  maxBoxWidth?: number,
  measureWidth: TextMeasureFn = defaultMeasureTextWidth
): { width: number; height: number; lines: string[]; padX: number; padY: number; lineHeight: number } {
  const { padX, padY, lineHeight } = getTextPadding(fontSize);
  const maxContentWidth =
    typeof maxBoxWidth === 'number' && Number.isFinite(maxBoxWidth)
      ? Math.max(12, maxBoxWidth - padX * 2)
      : undefined;

  const { lines, maxLineWidth } = layoutTextLines(text, fontSize, maxContentWidth, measureWidth);
  const width = Math.max(36, Math.ceil(maxLineWidth) + padX * 2);
  const height = Math.max(28, Math.ceil(lines.length * lineHeight) + padY * 2);

  return { width, height, lines, padX, padY, lineHeight };
}

/**
 * Finds the largest font size in [minFont, maxFont] whose rendered text fits completely inside (targetWidth, targetHeight).
 */
export function fitFontSizeToBox(
  text: string,
  targetWidth: number,
  targetHeight: number,
  minFont = 10,
  maxFont = 220,
  measureWidth: TextMeasureFn = defaultMeasureTextWidth
): number {
  let lo = minFont;
  let hi = maxFont;
  let best = minFont;

  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2);
    const measured = measureTextBox(text, mid, targetWidth, measureWidth);
    if (measured.width <= targetWidth + 0.5 && measured.height <= targetHeight + 0.5) {
      best = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }

  return best;
}

export type TextResizeHandle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

/**
 * Computes the updated local TextObject (fontSize, x, y, width, height) for a resize drag
 * so that rendered text NEVER overflows its selection bounding box while anchoring the opposite edge.
 */
export function computeResizedTextObject(
  initial: TextObject,
  handle: TextResizeHandle,
  targetLocalRect: Rect,
  measureWidth: TextMeasureFn = defaultMeasureTextWidth
): TextObject {
  const isHorizontalOnly = handle === 'e' || handle === 'w';
  const isVerticalOnly = handle === 'n' || handle === 's';

  let nextFontSize = initial.fontSize;
  let finalWidth = targetLocalRect.width;
  let finalHeight = targetLocalRect.height;

  if (isHorizontalOnly) {
    nextFontSize = initial.fontSize;
    const measured = measureTextBox(
      initial.text,
      nextFontSize,
      targetLocalRect.width,
      measureWidth
    );
    finalWidth = Math.max(targetLocalRect.width, measured.width);
    finalHeight = measured.height;
  } else if (isVerticalOnly) {
    const scaleY = targetLocalRect.height / Math.max(1, initial.height);
    nextFontSize = Math.max(10, Math.min(220, Math.round(initial.fontSize * scaleY)));
    const scaledMaxWidth = Math.max(48, Math.round(initial.width * scaleY));
    const measured = measureTextBox(
      initial.text,
      nextFontSize,
      scaledMaxWidth,
      measureWidth
    );
    finalWidth = measured.width;
    finalHeight = Math.max(targetLocalRect.height, measured.height);
  } else {
    // Corner drag: scale font size smoothly to fill targetLocalRect without ever overflowing
    nextFontSize = fitFontSizeToBox(
      initial.text,
      targetLocalRect.width,
      targetLocalRect.height,
      10,
      220,
      measureWidth
    );
    const measured = measureTextBox(
      initial.text,
      nextFontSize,
      targetLocalRect.width,
      measureWidth
    );
    finalWidth = Math.max(targetLocalRect.width, measured.width);
    finalHeight = Math.max(targetLocalRect.height, measured.height);
  }

  // Keep opposite edge anchored cleanly in local coordinates
  let nextX = targetLocalRect.x;
  let nextY = targetLocalRect.y;

  if (handle.includes('w')) {
    nextX = initial.x + initial.width - finalWidth;
  } else if (isVerticalOnly) {
    nextX = initial.x + (initial.width - finalWidth) / 2;
  } else {
    nextX = initial.x;
  }

  if (handle.includes('n')) {
    nextY = initial.y + initial.height - finalHeight;
  } else if (isHorizontalOnly) {
    nextY = initial.y + (initial.height - finalHeight) / 2;
  } else {
    nextY = initial.y;
  }

  return {
    ...initial,
    x: nextX,
    y: nextY,
    width: finalWidth,
    height: finalHeight,
    fontSize: nextFontSize,
  };
}
