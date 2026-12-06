import assert from 'node:assert/strict';
import test from 'node:test';
import { parseBoardProjectJson } from './exportUtils';
import {
  INTRO_HIDE_STORAGE_KEY,
  loadHideIntroOnStartup,
  saveHideIntroOnStartup,
} from './introStorage';

test('parseBoardProjectJson parses valid .board.json payload and preserves activePageId', () => {
  const raw = JSON.stringify({
    version: '1.0.0',
    savedAt: '2026-12-06T00:00:00.000Z',
    activePageId: 'p2',
    pages: [
      { id: 'p1', name: 'Intro', background: 'white', objects: [], strokes: [] },
      { id: 'p2', name: 'Graphs', background: 'dot-grid', objects: [], strokes: [] },
    ],
  });

  const result = parseBoardProjectJson(raw);
  assert.ok(result);
  assert.equal(result.pages.length, 2);
  assert.equal(result.activePageId, 'p2');
  assert.equal(result.pages[1].background, 'dot-grid');
});

test('parseBoardProjectJson supports raw page arrays and rejects invalid payloads', () => {
  const rawArr = JSON.stringify([
    { id: 'p1', name: 'Notes', background: 'line-page', objects: [], strokes: [] },
  ]);
  const arrResult = parseBoardProjectJson(rawArr);
  assert.ok(arrResult);
  assert.equal(arrResult.pages.length, 1);
  assert.equal(arrResult.activePageId, 'p1');

  assert.equal(parseBoardProjectJson('not json'), null);
  assert.equal(parseBoardProjectJson(JSON.stringify({ pages: [] })), null);
  assert.equal(
    parseBoardProjectJson(JSON.stringify({ pages: [{ name: 'missing arrays' }] })),
    null
  );
});

test('introStorage helpers load and save hide-intro preference cleanly when window.localStorage is present', () => {
  const store = new Map<string, string>();
  const prevWindow = (globalThis as { window?: unknown }).window;
  (globalThis as { window: unknown }).window = {
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
      removeItem: (k: string) => store.delete(k),
    },
  };

  try {
    assert.equal(loadHideIntroOnStartup(), false);
    assert.equal(saveHideIntroOnStartup(true), true);
    assert.equal(store.get(INTRO_HIDE_STORAGE_KEY), 'true');
    assert.equal(loadHideIntroOnStartup(), true);

    assert.equal(saveHideIntroOnStartup(false), true);
    assert.equal(loadHideIntroOnStartup(), false);
  } finally {
    (globalThis as { window?: unknown }).window = prevWindow;
  }
});
