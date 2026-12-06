import { jsPDF } from 'jspdf';
import JSZip from 'jszip';
import type { BoardPage } from '../types/board';
import { renderPageScene } from './boardRenderer';

const STORAGE_KEY = 'smart_teaching_board_v1';

export interface SavedBoardPayload {
  version: string;
  savedAt: string;
  activePageId: string;
  pages: BoardPage[];
}

export function saveBoardToStorage(pages: BoardPage[], activePageId: string): boolean {
  try {
    const payload: SavedBoardPayload = {
      version: '1.0.0',
      savedAt: new Date().toISOString(),
      activePageId,
      pages,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

export function loadBoardFromStorage(): SavedBoardPayload | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedBoardPayload;
    if (!Array.isArray(parsed.pages) || parsed.pages.length === 0) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function exportBoardAsProjectJson(pages: BoardPage[], activePageId: string): void {
  const payload: SavedBoardPayload = {
    version: '1.0.0',
    savedAt: new Date().toISOString(),
    activePageId,
    pages,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json',
  });
  triggerDownload(blob, 'smart-board-project.board.json');
}

export function parseBoardProjectJson(rawText: string): SavedBoardPayload | null {
  try {
    const parsed = JSON.parse(rawText) as unknown;
    const candidatePages: unknown = Array.isArray(parsed)
      ? parsed
      : parsed && typeof parsed === 'object'
      ? (parsed as { pages?: unknown }).pages
      : null;

    if (!Array.isArray(candidatePages) || candidatePages.length === 0) {
      return null;
    }

    const validPages: BoardPage[] = [];
    for (let i = 0; i < candidatePages.length; i++) {
      const p = candidatePages[i] as Partial<BoardPage> | null;
      if (!p || typeof p !== 'object') continue;
      if (!Array.isArray(p.objects) || !Array.isArray(p.strokes)) continue;
      validPages.push({
        id: typeof p.id === 'string' && p.id.trim() ? p.id : `imported_page_${i + 1}`,
        name: typeof p.name === 'string' && p.name.trim() ? p.name : `Page ${i + 1}`,
        background:
          p.background === 'black' ||
          p.background === 'dot-grid' ||
          p.background === 'line-page'
            ? p.background
            : 'white',
        objects: p.objects,
        strokes: p.strokes,
        ...(p.slideBatchMeta ? { slideBatchMeta: p.slideBatchMeta } : {}),
      });
    }

    if (validPages.length === 0) return null;

    const requestedActive =
      parsed && typeof parsed === 'object' && !Array.isArray(parsed)
        ? (parsed as { activePageId?: unknown }).activePageId
        : undefined;
    const activePageId =
      typeof requestedActive === 'string' &&
      validPages.some((p) => p.id === requestedActive)
        ? requestedActive
        : validPages[0].id;

    return {
      version: '1.0.0',
      savedAt: new Date().toISOString(),
      activePageId,
      pages: validPages,
    };
  } catch {
    return null;
  }
}

function renderPageToExportCanvas(page: BoardPage, width = 1600, height = 900): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    renderPageScene(ctx, width, height, page, { panX: 0, panY: 0, zoom: 1.15 });
  }
  return canvas;
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportPageAsPNG(page: BoardPage): void {
  const canvas = renderPageToExportCanvas(page);
  canvas.toBlob((blob) => {
    if (blob) {
      triggerDownload(blob, `${sanitizeFilename(page.name)}.png`);
    }
  }, 'image/png');
}

export function exportPageAsJPG(page: BoardPage): void {
  const canvas = renderPageToExportCanvas(page);
  canvas.toBlob(
    (blob) => {
      if (blob) {
        triggerDownload(blob, `${sanitizeFilename(page.name)}.jpg`);
      }
    },
    'image/jpeg',
    0.92
  );
}

export async function exportPagesAsPDF(
  pages: BoardPage[],
  resolvePage?: (page: BoardPage) => Promise<BoardPage>
): Promise<void> {
  const pdf = new jsPDF({
    orientation: 'landscape',
    unit: 'px',
    format: [1600, 900],
  });

  for (let idx = 0; idx < pages.length; idx++) {
    if (idx > 0) {
      pdf.addPage([1600, 900], 'landscape');
    }
    const targetPage = resolvePage ? await resolvePage(pages[idx]) : pages[idx];
    const canvas = renderPageToExportCanvas(targetPage, 1600, 900);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
    pdf.addImage(dataUrl, 'JPEG', 0, 0, 1600, 900);
  }

  pdf.save('teaching-board-notes.pdf');
}

/**
 * Generates a real valid .pptx (OpenXML Presentation) containing each board page as a widescreen slide.
 */
export async function exportPagesAsPPTX(
  pages: BoardPage[],
  resolvePage?: (page: BoardPage) => Promise<BoardPage>
): Promise<void> {
  const zip = new JSZip();

  const slideCount = pages.length;
  const contentTypesOverrides = pages
    .map(
      (_, i) =>
        `<Override PartName="/ppt/slides/slide${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`
    )
    .join('');

  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Default Extension="png" ContentType="image/png"/>
  <Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>
  <Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/>
  <Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/>
  ${contentTypesOverrides}
</Types>`
  );

  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/>
</Relationships>`
  );

  const sldIdList = pages
    .map((_, i) => `<p:sldId id="${256 + i}" r:id="rId${i + 2}"/>`)
    .join('');
  const presRels = pages
    .map(
      (_, i) =>
        `<Relationship Id="rId${i + 2}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${i + 1}.xml"/>`
    )
    .join('');

  zip.file(
    'ppt/presentation.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:presentation xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst>
  <p:sldIdLst>${sldIdList}</p:sldIdLst>
  <p:sldSz cx="12192000" cy="6858000" type="screen16x9"/>
  <p:notesSz cx="6858000" cy="9144000"/>
</p:presentation>`
  );

  zip.file(
    'ppt/_rels/presentation.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="slideMasters/slideMaster1.xml"/>
  ${presRels}
</Relationships>`
  );

  zip.file(
    'ppt/slideMasters/slideMaster1.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldMaster xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree></p:cSld>
  <p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst>
</p:sldMaster>`
  );

  zip.file(
    'ppt/slideMasters/_rels/slideMaster1.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
</Relationships>`
  );

  zip.file(
    'ppt/slideLayouts/slideLayout1.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldLayout xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" type="blank">
  <p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree></p:cSld>
</p:sldLayout>`
  );

  for (let i = 0; i < slideCount; i++) {
    const page = resolvePage ? await resolvePage(pages[i]) : pages[i];
    const canvas = renderPageToExportCanvas(page, 1600, 900);
    const dataUrl = canvas.toDataURL('image/png');
    const base64 = dataUrl.split(',')[1];
    zip.file(`ppt/media/image${i + 1}.png`, base64, { base64: true });

    zip.file(
      `ppt/slides/slide${i + 1}.xml`,
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld>
    <p:spTree>
      <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
      <p:grpSpPr/>
      <p:pic>
        <p:nvPicPr><p:cNvPr id="2" name="SlideImage${i + 1}"/><p:cNvPicPr/><p:nvPr/></p:nvPicPr>
        <p:blipFill><a:blip r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></p:blipFill>
        <p:spPr>
          <a:xfrm><a:off x="0" y="0"/><a:ext cx="12192000" cy="6858000"/></a:xfrm>
          <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>
        </p:spPr>
      </p:pic>
    </p:spTree>
  </p:cSld>
</p:sld>`
    );

    zip.file(
      `ppt/slides/_rels/slide${i + 1}.xml.rels`,
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/image${i + 1}.png"/>
</Relationships>`
    );
  }

  const blob = await zip.generateAsync({ type: 'blob' });
  triggerDownload(blob, 'teaching-board-slides.pptx');
}

export async function shareBoardPage(page: BoardPage): Promise<'shared' | 'downloaded'> {
  const canvas = renderPageToExportCanvas(page);
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/png')
  );
  if (!blob) return 'downloaded';

  const file = new File([blob], `${sanitizeFilename(page.name)}.png`, { type: 'image/png' });
  if (typeof navigator !== 'undefined' && navigator.share && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({
        title: page.name,
        text: 'Smart Teaching Board Note',
        files: [file],
      });
      return 'shared';
    } catch {
      // Fall back to download if share sheet cancelled or blocked
    }
  }
  triggerDownload(blob, `${sanitizeFilename(page.name)}.png`);
  return 'downloaded';
}

function sanitizeFilename(name: string): string {
  const cleaned = name.trim().replace(/[^\w\u0980-\u09FF-]+/g, '-');
  return cleaned || 'board-page';
}
