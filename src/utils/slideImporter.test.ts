import assert from 'node:assert/strict';
import test from 'node:test';
import JSZip from 'jszip';
import {
  applySlideBatchWindow,
  buildDeckPlaceholderPages,
  extractTextLinesFromSlideXml,
  isImportedSlideBgObject,
  parsePptxArrayBuffer,
} from './slideImporter';

let seq = 1;
const testId = () => `t_${seq++}`;

async function buildSamplePptxBuffer(slideCount: number): Promise<ArrayBuffer> {
  const zip = new JSZip();
  for (let i = 1; i <= slideCount; i++) {
    zip.file(
      `ppt/slides/slide${i}.xml`,
      `<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
        <p:cSld><p:spTree><p:sp><p:txBody>
          <a:p><a:r><a:t>Lesson Title ${i} &amp; Notes</a:t></a:r></a:p>
          <a:p><a:r><a:t>Key point for slide ${i}</a:t></a:r></a:p>
        </p:txBody></p:sp></p:spTree></p:cSld>
      </p:sld>`
    );
  }
  return zip.generateAsync({ type: 'arraybuffer' });
}

test('extractTextLinesFromSlideXml decodes XML entities and preserves paragraphs', () => {
  const xml = `
    <p:sld><p:cSld><p:spTree><p:sp><p:txBody>
      <a:p><a:r><a:t>Algebra &amp; Geometry</a:t></a:r></a:p>
      <a:p><a:r><a:t>x &lt; 10 &gt; 2</a:t></a:r></a:p>
    </p:txBody></p:sp></p:spTree></p:cSld></p:sld>
  `;
  assert.deepEqual(extractTextLinesFromSlideXml(xml), [
    'Algebra & Geometry',
    'x < 10 > 2',
  ]);
});

test('parsePptxArrayBuffer sorts slides numerically beyond slide 9 and enforces maxSlidesAllowed', async () => {
  const buf = await buildSamplePptxBuffer(18);
  const deck = await parsePptxArrayBuffer(buf, 'Physics Deck', 15, 'deck_1');

  assert.equal(deck.originalTotalSlides, 18);
  assert.equal(deck.importedSlidesCount, 15);
  assert.equal(deck.truncatedByLimit, true);
  assert.equal(deck.slidesPreview[0], 'Lesson Title 1 & Notes — Key point for slide 1');
  assert.equal(deck.slidesPreview[9], 'Lesson Title 10 & Notes — Key point for slide 10');
  assert.equal(deck.slidesPreview[14], 'Lesson Title 15 & Notes — Key point for slide 15');
});

test('applySlideBatchWindow materializes active batch and dehydrates off-batch without losing user strokes', async () => {
  const buf = await buildSamplePptxBuffer(14);
  const deck = await parsePptxArrayBuffer(buf, 'Bio Deck', 14, 'deck_bio');
  let pages = buildDeckPlaceholderPages(deck, testId);

  assert.equal(pages.length, 14);
  assert.equal(pages.every((p) => p.slideBatchMeta?.isMaterialized === false), true);

  // Load Batch 0 (slides 0..10)
  pages = await applySlideBatchWindow(
    pages,
    deck,
    0,
    10,
    'saver',
    testId,
    { x: 500, y: 350 }
  );

  for (let i = 0; i < 10; i++) {
    assert.equal(pages[i].slideBatchMeta?.isMaterialized, true);
    assert.equal(pages[i].objects.some(isImportedSlideBgObject), true);
  }
  for (let i = 10; i < 14; i++) {
    assert.equal(pages[i].slideBatchMeta?.isMaterialized, false);
    assert.equal(pages[i].objects.length, 0);
  }

  // Simulate teacher drawing a stroke + adding a user text note on Slide 1 (index 0)
  pages[0] = {
    ...pages[0],
    strokes: [
      {
        id: 'teacher_stroke_1',
        penType: 'pen',
        color: '#2563EB',
        size: 4,
        opacity: 1,
        points: [
          { x: 100, y: 100 },
          { x: 200, y: 180 },
        ],
        createdAt: 1000,
      },
    ],
    objects: [
      ...pages[0].objects,
      {
        id: 'teacher_note_1',
        kind: 'text',
        text: 'Exam Tip',
        fontSize: 22,
        color: '#DC2626',
        x: 120,
        y: 120,
        width: 110,
        height: 30,
      },
    ],
  };

  // Switch to Batch 1 (slides 10..14)
  pages = await applySlideBatchWindow(
    pages,
    deck,
    10,
    14,
    'saver',
    testId,
    { x: 500, y: 350 }
  );

  // Slide 0 is dehydrated: heavy imported background is removed, teacher stroke & note preserved!
  assert.equal(pages[0].slideBatchMeta?.isMaterialized, false);
  assert.equal(pages[0].objects.some(isImportedSlideBgObject), false);
  assert.equal(pages[0].objects.some((o) => o.id === 'teacher_note_1'), true);
  assert.equal(pages[0].strokes.length, 1);
  assert.equal(pages[0].strokes[0].id, 'teacher_stroke_1');

  // Batch 1 slides (10..13) are materialized
  for (let i = 10; i < 14; i++) {
    assert.equal(pages[i].slideBatchMeta?.isMaterialized, true);
    assert.equal(pages[i].objects.some(isImportedSlideBgObject), true);
  }
});
