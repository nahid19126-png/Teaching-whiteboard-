import JSZip from 'jszip';
import type { BoardObject, BoardPage, ImageObject, Point } from '../types/board';
import type { MemoryMode } from './deviceConfig';

export const SLIDE_BG_ALT_PREFIX = '__slide_bg__:';

export interface PptxSlideDescriptor {
  slideNumber: number;
  title: string;
  bodyLines: string[];
  previewText: string;
  mediaPath?: string;
}

export interface RenderedSlideResult {
  imageDataUrl: string;
  width: number;
  height: number;
  previewText?: string;
}

export interface ParsedSlideDeck {
  deckId: string;
  deckTitle: string;
  sourceType: 'pdf' | 'pptx';
  originalTotalSlides: number;
  importedSlidesCount: number;
  truncatedByLimit: boolean;
  slidesPreview: string[];
  renderSlide: (
    slideIndex: number,
    memoryMode: MemoryMode
  ) => Promise<RenderedSlideResult>;
  destroy?: () => void;
}

function decodeXmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, num) => String.fromCharCode(Number(num)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) =>
      String.fromCharCode(parseInt(hex, 16))
    );
}

export function extractTextLinesFromSlideXml(xml: string): string[] {
  const lines: string[] = [];
  const paragraphMatches = xml.match(/<a:p\b[\s\S]*?<\/a:p>/g);

  if (paragraphMatches && paragraphMatches.length > 0) {
    for (const para of paragraphMatches) {
      const textParts: string[] = [];
      const textMatches = para.matchAll(/<a:t\b[^>]*>([\s\S]*?)<\/a:t>/g);
      for (const m of textMatches) {
        const decoded = decodeXmlEntities(m[1]).trim();
        if (decoded) textParts.push(decoded);
      }
      const line = textParts.join(' ').trim();
      if (line) lines.push(line);
    }
  } else {
    const textMatches = xml.matchAll(/<a:t\b[^>]*>([\s\S]*?)<\/a:t>/g);
    for (const m of textMatches) {
      const decoded = decodeXmlEntities(m[1]).trim();
      if (decoded) lines.push(decoded);
    }
  }

  return lines;
}

function extractPrimaryImagePathFromRels(relsXml: string): string | undefined {
  const relMatches = relsXml.matchAll(/<Relationship\b([^>]+?)\/>/gi);
  for (const m of relMatches) {
    const attrs = m[1];
    const typeMatch = attrs.match(/Type="([^"]+)"/i);
    const targetMatch = attrs.match(/Target="([^"]+)"/i);
    if (!typeMatch || !targetMatch) continue;
    if (typeMatch[1].toLowerCase().includes('/image')) {
      const rawTarget = targetMatch[1].replace(/\\/g, '/');
      if (rawTarget.startsWith('../')) {
        return `ppt/${rawTarget.slice(3)}`;
      }
      if (rawTarget.startsWith('/')) {
        return rawTarget.slice(1);
      }
      return rawTarget.startsWith('ppt/') ? rawTarget : `ppt/slides/${rawTarget}`;
    }
  }
  return undefined;
}

function getMimeTypeForPath(path: string): string {
  const lower = path.toLowerCase();
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.gif')) return 'image/gif';
  if (lower.endsWith('.svg')) return 'image/svg+xml';
  return 'image/png';
}

function buildFallbackSvgSlideDataUrl(
  title: string,
  bodyLines: string[],
  slideNumber: number
): string {
  const safeTitle = title
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  const safeBody = bodyLines
    .slice(0, 6)
    .map(
      (line, idx) =>
        `<text x="64" y="${150 + idx * 42}" font-size="24" fill="#334155" font-family="sans-serif">${line
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')}</text>`
    )
    .join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="540" viewBox="0 0 960 540"><rect width="960" height="540" fill="#ffffff"/><text x="64" y="88" font-size="34" font-weight="700" fill="#0f172a" font-family="sans-serif">${
    safeTitle || `Slide ${slideNumber}`
  }</text>${safeBody}</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

async function renderPptxSlideCanvasDataUrl(
  descriptor: PptxSlideDescriptor,
  embeddedImageDataUrl: string | null,
  memoryMode: MemoryMode
): Promise<RenderedSlideResult> {
  const worldWidth = 860;
  const worldHeight = 484; // 16:9 presentation aspect

  if (typeof document === 'undefined') {
    return {
      imageDataUrl:
        embeddedImageDataUrl ??
        buildFallbackSvgSlideDataUrl(
          descriptor.title,
          descriptor.bodyLines,
          descriptor.slideNumber
        ),
      width: worldWidth,
      height: worldHeight,
      previewText: descriptor.previewText,
    };
  }

  const pixelWidth =
    memoryMode === 'saver' ? 960 : memoryMode === 'balanced' ? 1280 : 1440;
  const pixelHeight = Math.round((pixelWidth * 9) / 16);

  const canvas = document.createElement('canvas');
  canvas.width = pixelWidth;
  canvas.height = pixelHeight;
  const ctx = canvas.getContext('2d');

  if (!ctx) {
    return {
      imageDataUrl:
        embeddedImageDataUrl ??
        buildFallbackSvgSlideDataUrl(
          descriptor.title,
          descriptor.bodyLines,
          descriptor.slideNumber
        ),
      width: worldWidth,
      height: worldHeight,
      previewText: descriptor.previewText,
    };
  }

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, pixelWidth, pixelHeight);

  if (embeddedImageDataUrl) {
    const img = await new Promise<HTMLImageElement | null>((resolve) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => resolve(null);
      el.src = embeddedImageDataUrl;
    });

    if (img) {
      const hasOverlayText =
        descriptor.title.length > 0 || descriptor.bodyLines.length > 0;
      if (!hasOverlayText) {
        // Pure slide image (e.g. exported PPTX slides) — fit cleanly edge-to-edge
        const scale = Math.min(pixelWidth / img.width, pixelHeight / img.height);
        const drawW = img.width * scale;
        const drawH = img.height * scale;
        const drawX = (pixelWidth - drawW) / 2;
        const drawY = (pixelHeight - drawH) / 2;
        ctx.drawImage(img, drawX, drawY, drawW, drawH);
      } else {
        // Mixed slide: reserve right half for embedded graphic and left half for text
        const imgBoxW = pixelWidth * 0.44;
        const imgBoxH = pixelHeight * 0.72;
        const scale = Math.min(imgBoxW / img.width, imgBoxH / img.height);
        const drawW = img.width * scale;
        const drawH = img.height * scale;
        ctx.drawImage(
          img,
          pixelWidth * 0.52 + (imgBoxW - drawW) / 2,
          pixelHeight * 0.18 + (imgBoxH - drawH) / 2,
          drawW,
          drawH
        );
      }
    }
  }

  const hasText = descriptor.title.length > 0 || descriptor.bodyLines.length > 0;
  if (hasText) {
    const padX = Math.round(pixelWidth * 0.06);
    const maxTextWidth = embeddedImageDataUrl
      ? Math.round(pixelWidth * 0.43)
      : Math.round(pixelWidth * 0.88);
    let cursorY = Math.round(pixelHeight * 0.15);

    if (descriptor.title) {
      const titleFontSize = Math.round(pixelWidth * 0.036);
      ctx.fillStyle = '#0f172a';
      ctx.font = `700 ${titleFontSize}px Inter, system-ui, sans-serif`;
      cursorY = drawWrappedCanvasText(
        ctx,
        descriptor.title,
        padX,
        cursorY,
        maxTextWidth,
        Math.round(titleFontSize * 1.25)
      );
      cursorY += Math.round(pixelHeight * 0.03);
    }

    const bodyFontSize = Math.round(pixelWidth * 0.022);
    ctx.fillStyle = '#334155';
    ctx.font = `400 ${bodyFontSize}px Inter, system-ui, sans-serif`;
    const lineHeight = Math.round(bodyFontSize * 1.45);
    for (const line of descriptor.bodyLines) {
      if (cursorY > pixelHeight - lineHeight) break;
      cursorY = drawWrappedCanvasText(
        ctx,
        `• ${line}`,
        padX,
        cursorY,
        maxTextWidth,
        lineHeight
      );
      cursorY += Math.round(bodyFontSize * 0.35);
    }
  } else if (!embeddedImageDataUrl) {
    // Blank slide watermark
    ctx.fillStyle = '#64748b';
    ctx.font = `600 ${Math.round(pixelWidth * 0.028)}px Inter, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(
      `Slide ${descriptor.slideNumber}`,
      pixelWidth / 2,
      pixelHeight / 2
    );
    ctx.textAlign = 'left';
  }

  // Subtle slide number badge in bottom-right corner
  ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
  ctx.font = `600 ${Math.round(pixelWidth * 0.014)}px monospace`;
  ctx.textAlign = 'right';
  ctx.fillText(
    `${descriptor.slideNumber}`,
    pixelWidth - Math.round(pixelWidth * 0.03),
    pixelHeight - Math.round(pixelHeight * 0.03)
  );
  ctx.textAlign = 'left';

  const quality = memoryMode === 'saver' ? 0.8 : 0.9;
  return {
    imageDataUrl: canvas.toDataURL('image/jpeg', quality),
    width: worldWidth,
    height: worldHeight,
    previewText: descriptor.previewText,
  };
}

function drawWrappedCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  startY: number,
  maxWidth: number,
  lineHeight: number
): number {
  const words = text.split(/\s+/);
  let line = '';
  let y = startY;
  for (const word of words) {
    const testLine = line ? `${line} ${word}` : word;
    if (ctx.measureText(testLine).width > maxWidth && line) {
      ctx.fillText(line, x, y);
      line = word;
      y += lineHeight;
    } else {
      line = testLine;
    }
  }
  if (line) {
    ctx.fillText(line, x, y);
    y += lineHeight;
  }
  return y;
}

export async function parsePptxArrayBuffer(
  buffer: ArrayBuffer,
  deckTitle: string,
  maxSlidesAllowed: number,
  deckId: string
): Promise<ParsedSlideDeck> {
  const zip = await JSZip.loadAsync(buffer);

  const slideEntries = Object.keys(zip.files)
    .map((path) => {
      const m = path.match(/^ppt\/slides\/slide(\d+)\.xml$/i);
      return m ? { path, slideNumber: Number(m[1]) } : null;
    })
    .filter((entry): entry is { path: string; slideNumber: number } => Boolean(entry))
    .sort((a, b) => a.slideNumber - b.slideNumber);

  const originalTotalSlides = slideEntries.length;
  const clampedLimit = Math.max(1, maxSlidesAllowed);
  const importedSlidesCount = Math.min(originalTotalSlides, clampedLimit);
  const truncatedByLimit = originalTotalSlides > importedSlidesCount;

  const descriptors: PptxSlideDescriptor[] = [];
  for (let i = 0; i < importedSlidesCount; i++) {
    const entry = slideEntries[i];
    const xml = (await zip.file(entry.path)?.async('string')) ?? '';
    const lines = extractTextLinesFromSlideXml(xml);
    const title = lines[0] ?? '';
    const bodyLines = lines.slice(1);
    const previewText =
      lines.slice(0, 2).join(' — ').slice(0, 96) ||
      `Slide ${entry.slideNumber}`;

    const relsPath = `ppt/slides/_rels/slide${entry.slideNumber}.xml.rels`;
    const relsXml = (await zip.file(relsPath)?.async('string')) ?? '';
    const mediaPath = relsXml ? extractPrimaryImagePathFromRels(relsXml) : undefined;

    descriptors.push({
      slideNumber: entry.slideNumber,
      title,
      bodyLines,
      previewText,
      mediaPath,
    });
  }

  return {
    deckId,
    deckTitle,
    sourceType: 'pptx',
    originalTotalSlides,
    importedSlidesCount,
    truncatedByLimit,
    slidesPreview: descriptors.map((d) => d.previewText),
    renderSlide: async (slideIndex: number, memoryMode: MemoryMode) => {
      const desc = descriptors[slideIndex];
      if (!desc) {
        throw new Error(`Slide index ${slideIndex} out of bounds`);
      }
      let embeddedDataUrl: string | null = null;
      if (desc.mediaPath) {
        const mediaFile = zip.file(desc.mediaPath);
        if (mediaFile) {
          const base64 = await mediaFile.async('base64');
          const mime = getMimeTypeForPath(desc.mediaPath);
          embeddedDataUrl = `data:${mime};base64,${base64}`;
        }
      }
      return renderPptxSlideCanvasDataUrl(desc, embeddedDataUrl, memoryMode);
    },
  };
}

export async function parsePdfArrayBuffer(
  buffer: ArrayBuffer,
  deckTitle: string,
  maxSlidesAllowed: number,
  deckId: string
): Promise<ParsedSlideDeck> {
  const pdfjs = await import('pdfjs-dist');
  const workerMod = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
  pdfjs.GlobalWorkerOptions.workerSrc = workerMod.default;

  const loadingTask = pdfjs.getDocument({
    data: new Uint8Array(buffer),
  });
  const pdfDoc = await loadingTask.promise;

  const originalTotalSlides = pdfDoc.numPages;
  const clampedLimit = Math.max(1, maxSlidesAllowed);
  const importedSlidesCount = Math.min(originalTotalSlides, clampedLimit);
  const truncatedByLimit = originalTotalSlides > importedSlidesCount;
  const slidesPreview = Array.from(
    { length: importedSlidesCount },
    (_, i) => `PDF Page ${i + 1}`
  );

  return {
    deckId,
    deckTitle,
    sourceType: 'pdf',
    originalTotalSlides,
    importedSlidesCount,
    truncatedByLimit,
    slidesPreview,
    renderSlide: async (slideIndex: number, memoryMode: MemoryMode) => {
      const pdfPage = await pdfDoc.getPage(slideIndex + 1);
      const baseViewport = pdfPage.getViewport({ scale: 1 });
      const targetPixelWidth =
        memoryMode === 'saver' ? 920 : memoryMode === 'balanced' ? 1240 : 1480;
      const scale = Math.max(
        0.5,
        Math.min(2.5, targetPixelWidth / Math.max(1, baseViewport.width))
      );
      const viewport = pdfPage.getViewport({ scale });

      const canvas = document.createElement('canvas');
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('Could not obtain 2D context for PDF rendering');
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      await pdfPage.render({
        canvasContext: ctx,
        canvas,
        viewport,
      }).promise;

      const worldWidth = 860;
      const worldHeight = Math.max(
        320,
        Math.round(worldWidth * (viewport.height / Math.max(1, viewport.width)))
      );
      const quality = memoryMode === 'saver' ? 0.8 : 0.9;
      const imageDataUrl = canvas.toDataURL('image/jpeg', quality);
      pdfPage.cleanup();

      return {
        imageDataUrl,
        width: worldWidth,
        height: worldHeight,
        previewText: `PDF Page ${slideIndex + 1}`,
      };
    },
    destroy: () => {
      void loadingTask.destroy();
    },
  };
}

export async function parsePresentationFile(
  file: File,
  maxSlidesAllowed: number,
  deckId: string
): Promise<ParsedSlideDeck> {
  const lowerName = file.name.toLowerCase();
  const baseTitle = file.name.replace(/\.(pdf|pptx)$/i, '') || 'Presentation';
  const buffer = await file.arrayBuffer();

  if (lowerName.endsWith('.pdf') || file.type === 'application/pdf') {
    return parsePdfArrayBuffer(buffer, baseTitle, maxSlidesAllowed, deckId);
  }
  if (
    lowerName.endsWith('.pptx') ||
    file.type.includes('presentationml')
  ) {
    return parsePptxArrayBuffer(buffer, baseTitle, maxSlidesAllowed, deckId);
  }
  throw new Error('Unsupported file format. Please choose a .pdf or .pptx file.');
}

export function buildDeckPlaceholderPages(
  deck: ParsedSlideDeck,
  createId: () => string
): BoardPage[] {
  return Array.from({ length: deck.importedSlidesCount }, (_, i) => ({
    id: createId(),
    name: `${deck.deckTitle} · Slide ${i + 1}`,
    background: 'white',
    objects: [],
    strokes: [],
    slideBatchMeta: {
      deckId: deck.deckId,
      deckTitle: deck.deckTitle,
      slideIndex: i,
      totalSlides: deck.importedSlidesCount,
      sourceType: deck.sourceType,
      isMaterialized: false,
      previewText: deck.slidesPreview[i] ?? `Slide ${i + 1}`,
    },
  }));
}

export function isImportedSlideBgObject(obj: BoardObject): boolean {
  return (
    obj.kind === 'image' &&
    typeof obj.alt === 'string' &&
    obj.alt.startsWith(SLIDE_BG_ALT_PREFIX)
  );
}

/**
 * Materializes slides inside [batchStart, batchEnd) for the target deck while
 * safely dehydrating off-batch imported raster backgrounds so low-RAM devices
 * never hold dozens of full-resolution bitmaps simultaneously. Teacher-drawn
 * strokes and user-added objects remain untouched on every slide.
 */
export async function applySlideBatchWindow(
  pages: BoardPage[],
  deck: ParsedSlideDeck,
  batchStart: number,
  batchEnd: number,
  memoryMode: MemoryMode,
  createId: () => string,
  centerWorld: Point
): Promise<BoardPage[]> {
  const updated: BoardPage[] = [];

  for (const page of pages) {
    const meta = page.slideBatchMeta;
    if (!meta || meta.deckId !== deck.deckId) {
      updated.push(page);
      continue;
    }

    const inBatch = meta.slideIndex >= batchStart && meta.slideIndex < batchEnd;

    if (!inBatch) {
      // Dehydrate heavy imported background image(s), preserve all user strokes & objects
      if (!meta.isMaterialized) {
        updated.push(page);
        continue;
      }
      updated.push({
        ...page,
        objects: page.objects.filter((o) => !isImportedSlideBgObject(o)),
        slideBatchMeta: {
          ...meta,
          isMaterialized: false,
        },
      });
      continue;
    }

    // Slide belongs to active batch
    if (meta.isMaterialized && page.objects.some(isImportedSlideBgObject)) {
      updated.push(page);
      continue;
    }

    const rendered = await deck.renderSlide(meta.slideIndex, memoryMode);
    const bgObject: ImageObject = {
      id: createId(),
      kind: 'image',
      src: rendered.imageDataUrl,
      alt: `${SLIDE_BG_ALT_PREFIX}${deck.deckId}:${meta.slideIndex}`,
      x: centerWorld.x - rendered.width / 2,
      y: centerWorld.y - rendered.height / 2,
      width: rendered.width,
      height: rendered.height,
    };

    // Strip any stale imported background first, then prepend fresh slide image behind user objects
    const nonBgObjects = page.objects.filter((o) => !isImportedSlideBgObject(o));
    updated.push({
      ...page,
      objects: [bgObject, ...nonBgObjects],
      slideBatchMeta: {
        ...meta,
        isMaterialized: true,
        previewText: rendered.previewText ?? meta.previewText,
      },
    });
  }

  return updated;
}
