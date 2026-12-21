import { test } from 'node:test';
import assert from 'node:assert/strict';
import { imageSize, iconShaped, logoCandidates, findIcon } from '../scripts/icon.mjs';

const png = (w, h) => { const b = Buffer.alloc(32); b.writeUInt32BE(0x89504e47, 0); b.writeUInt32BE(w, 16); b.writeUInt32BE(h, 20); return b; };

test('reads picture sizes', () => {
  assert.deepEqual(imageSize(png(512, 512)), { w: 512, h: 512 });
  assert.deepEqual(imageSize(Buffer.from('<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"></svg>')), { w: 24, h: 24, svg: true });
  assert.deepEqual(imageSize(Buffer.from('<svg width="120" height="20"></svg>')), { w: 120, h: 20, svg: true });
  const gif = Buffer.from('GIF89a\x40\x00\x40\x00\x00\x00', 'latin1');
  assert.deepEqual(imageSize(gif), { w: 64, h: 64 });
  assert.equal(imageSize(Buffer.from('not a picture')), null);
});

test('only square, big enough pictures count as icons', () => {
  assert.ok(iconShaped({ w: 256, h: 256 }));
  assert.ok(!iconShaped({ w: 1280, h: 640 }));
  assert.ok(!iconShaped({ w: 32, h: 32 }));
  assert.ok(iconShaped({ w: 24, h: 24, svg: true }));
  assert.ok(!iconShaped(null));
});

test('README logos: named ones first, badges and outside hosts skipped', () => {
  const html = `<p><img src="https://camo.githubusercontent.com/abc" data-canonical-src="https://img.shields.io/badge/x" alt="build"></p>
    <img src="docs/screen.png" alt="Main window"><img src="https://github.com/o/r/raw/main/assets/logo.svg" alt="">
    <img src="https://example.com/icon.png" alt="icon">`;
  assert.deepEqual(logoCandidates(html, 'o/r'), ['https://raw.githubusercontent.com/o/r/main/assets/logo.svg', 'https://raw.githubusercontent.com/o/r/HEAD/docs/screen.png']);
});

test('findIcon takes the first candidate that is icon-shaped', async () => {
  const pics = { 'icon.png': png(1280, 640), 'logo.png': png(256, 256) };
  const fetcher = async url => { const k = url.split('/').pop(); return pics[k] ? { ok: true, headers: new Map(), arrayBuffer: async () => pics[k] } : { ok: false }; };
  assert.equal(await findIcon('o/r', '<img src="logo.png" alt="logo">', fetcher), 'https://raw.githubusercontent.com/o/r/HEAD/logo.png');
  assert.equal(await findIcon('o/r', '', fetcher), undefined);
});
