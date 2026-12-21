// Finds an app's own icon for the catalog, so shelves show app icons instead of developers' profile photos.
// Tried in order: the Android store icon (fastlane/F-Droid metadata), then a square logo near the top of the README.
// Only pictures on GitHub's own servers are kept, so visitors' devices still talk to nobody else.

const BADGE = /badge|shields\.io|badgen|travis-ci|circleci|codecov|sonarcloud|repology|star-history|opencollective|ko-fi|buymeacoffee|liberapay|patreon|sponsor|discord|weblate|crowdin|get-it-on|download-on|google-play|app-?store|f-?droid|flathub|snapcraft|\/actions\/|\/workflows\//i;
const GITHUB = /^https:\/\/(camo|raw)\.githubusercontent\.com\//;
const unescape = s => s.replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, '\'').replace(/&amp;/g, '&');

/** Width and height of a PNG, GIF, JPEG, WebP or SVG from its bytes; null if unknown. */
export function imageSize(buf) {
  const b = Buffer.from(buf);
  if (b.length > 24 && b.readUInt32BE(0) === 0x89504e47) return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
  if (b.length > 10 && b.toString('latin1', 0, 3) === 'GIF') return { w: b.readUInt16LE(6), h: b.readUInt16LE(8) };
  if (b.length > 30 && b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') {
    const kind = b.toString('latin1', 12, 16);
    if (kind === 'VP8X') return { w: 1 + b.readUIntLE(24, 3), h: 1 + b.readUIntLE(27, 3) };
    if (kind === 'VP8L') { const n = b.readUInt32LE(21); return { w: 1 + (n & 0x3fff), h: 1 + ((n >> 14) & 0x3fff) }; }
    if (kind === 'VP8 ') return { w: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff };
  }
  if (b.length > 4 && b[0] === 0xff && b[1] === 0xd8) {
    for (let i = 2; i + 9 < b.length;) {
      if (b[i] !== 0xff) return null;
      const m = b[i + 1], len = b.readUInt16BE(i + 2);
      if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return { w: b.readUInt16BE(i + 7), h: b.readUInt16BE(i + 5) };
      i += 2 + len;
    }
    return null;
  }
  const text = b.toString('utf8', 0, Math.min(b.length, 4000));
  if (/<svg[\s>]/i.test(text)) {
    const tag = text.match(/<svg\b[^>]*>/i)?.[0] || '';
    const vb = tag.match(/viewBox\s*=\s*["']\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)/i);
    if (vb) return { w: +vb[1], h: +vb[2], svg: true };
    const w = parseFloat(tag.match(/\swidth\s*=\s*["']([\d.]+)/i)?.[1]), h = parseFloat(tag.match(/\sheight\s*=\s*["']([\d.]+)/i)?.[1]);
    return w && h ? { w, h, svg: true } : null;
  }
  return null;
}

/** A square picture big enough to show as an app icon. */
export const iconShaped = s => !!s && s.w > 0 && s.h > 0 && s.w / s.h > 0.85 && s.w / s.h < 1.18 && (s.svg || Math.min(s.w, s.h) >= 64);

/** Pictures in a rendered README that could be the app's logo, best first: named logo or icon, then the first two pictures. */
export function logoCandidates(html, full) {
  const out = [];
  [...String(html).matchAll(/<img\b[^>]*>/gi)].slice(0, 12).forEach(([tag], i) => {
    const at = n => unescape(tag.match(new RegExp(`\\s${n}="([^"]*)"`, 'i'))?.[1] || '');
    const canon = at('data-canonical-src') || at('src'), alt = at('alt');
    if (!at('src') || BADGE.test(`${canon} ${alt}`) || /[?&]jwt=/.test(at('src'))) return;
    let src;
    try { src = new URL(at('src'), `https://raw.githubusercontent.com/${full}/HEAD/`).href; } catch { return; }
    // github.com/o/r/raw|blob/ref/path redirects to raw.githubusercontent.com, which is what the page may load
    src = src.replace(/^https:\/\/github\.com\/([\w.-]+\/[\w.-]+)\/(?:raw|blob)\/(.+?)(\?raw=true)?$/, 'https://raw.githubusercontent.com/$1/$2');
    if (!GITHUB.test(src)) return;
    const named = /logo|icon/i.test(`${canon} ${alt}`);
    if (named || i < 2) out.push({ src, score: (named ? 2 : 0) + (i < 2 ? 1 : 0) - i / 100 });
  });
  return out.sort((a, b) => b.score - a.score).map(c => c.src).filter((s, i, all) => all.indexOf(s) === i).slice(0, 3);
}

export const fastlaneIcon = full => `https://raw.githubusercontent.com/${full}/HEAD/fastlane/metadata/android/en-US/images/icon.png`;

/** The first candidate that loads and is icon-shaped, or undefined. */
export async function findIcon(full, readmeHtml, fetcher = fetch) {
  for (const src of [fastlaneIcon(full), ...logoCandidates(readmeHtml, full)]) {
    try {
      const r = await fetcher(src, { headers: { 'User-Agent': 'rightfile-catalog' } });
      if (!r.ok || +(r.headers.get('content-length') || 0) > 3e5) continue; // an icon this big costs phones too much data
      if (iconShaped(imageSize(await r.arrayBuffer()))) return src;
    } catch { /* next one */ }
  }
}
