import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { detectPwaEnvironment } from './pwa';

test('detectPwaEnvironment identifies standalone, iOS, iframe, and SW support cleanly', () => {
  const ipadEnv = detectPwaEnvironment({
    matchMediaStandalone: false,
    userAgent:
      'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1',
    inIframe: true,
    isSecureContext: true,
    hasServiceWorker: true,
  });
  assert.equal(ipadEnv.isStandalone, false);
  assert.equal(ipadEnv.isIOS, true);
  assert.equal(ipadEnv.isInIframe, true);
  assert.equal(ipadEnv.supportsServiceWorker, true);

  const installedDesktop = detectPwaEnvironment({
    matchMediaStandalone: true,
    userAgent: 'Mozilla/5.0 (X11; Linux x86_64) Chrome/128.0.0.0',
    inIframe: false,
    isSecureContext: true,
    hasServiceWorker: true,
  });
  assert.equal(installedDesktop.isStandalone, true);
  assert.equal(installedDesktop.isIOS, false);
  assert.equal(installedDesktop.isInIframe, false);
});

test('public/manifest.json satisfies PWA installability requirements', () => {
  const manifestRaw = fs.readFileSync(
    path.resolve(process.cwd(), 'public/manifest.json'),
    'utf8'
  );
  const manifest = JSON.parse(manifestRaw) as {
    id: string;
    name: string;
    short_name: string;
    display: string;
    start_url: string;
    scope: string;
    icons: Array<{ src: string; sizes: string; type: string; purpose: string }>;
  };

  assert.equal(manifest.name, 'Smart Drawing / Teaching Board App');
  assert.ok(manifest.short_name.length <= 12);
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.start_url, './');
  assert.equal(manifest.scope, './');

  const has192Any = manifest.icons.some(
    (i) => i.sizes === '192x192' && i.type === 'image/png' && i.purpose === 'any'
  );
  const has512Any = manifest.icons.some(
    (i) => i.sizes === '512x512' && i.type === 'image/png' && i.purpose === 'any'
  );
  const has512Maskable = manifest.icons.some(
    (i) => i.sizes === '512x512' && i.type === 'image/png' && i.purpose === 'maskable'
  );

  assert.ok(has192Any, 'Expected 192x192 PNG icon with purpose "any"');
  assert.ok(has512Any, 'Expected 512x512 PNG icon with purpose "any"');
  assert.ok(has512Maskable, 'Expected 512x512 PNG icon with purpose "maskable"');

  for (const icon of manifest.icons) {
    const cleanRel = icon.src.replace(/^\.\//, '');
    assert.ok(
      fs.existsSync(path.resolve(process.cwd(), 'public', cleanRel)),
      `Missing icon file public/${cleanRel}`
    );
  }
});
