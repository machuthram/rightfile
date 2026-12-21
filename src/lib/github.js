// GitHub's public API, called straight from this device: there is no RightFile server in between.
// Answers are kept for 10 minutes, and reused when GitHub can't be reached or its free limit is used up.
// No manual ETag: GitHub only waives the limit for 304s on signed-in requests, and the browser's own cache already revalidates.
import { storeLinks } from './match.js';

const API = 'https://api.github.com/';
const rate = { left: null, reset: 0 };
export const trimRepo = r => ({ full: r.full_name, description: r.description, homepage: r.homepage, stars: r.stargazers_count,
  forks: r.forks_count, language: r.language, avatar: r.owner?.avatar_url, org: r.owner?.type === 'Organization' || undefined, archived: r.archived, pushed: r.pushed_at,
  license: r.license?.spdx_id, topics: (r.topics || []).slice(0, 8) });
export const trimReleases = d => d.map((r, i) => ({ tag: r.tag_name, name: r.name, draft: r.draft, prerelease: r.prerelease,
  published: r.published_at, url: r.html_url, links: storeLinks(r.body), notes: i < 3 ? notesFrom(r.body) : undefined,
  assets: r.assets.map(a => ({ name: a.name, size: a.size, url: a.browser_download_url, downloads: a.download_count })) }));
const TRIM = [ // keep only what the app shows, so the cache stays small
  [/^search\/repositories\?/, d => ({ total: d.total_count, items: d.items.map(trimRepo) })],
  [/^repos\/[\w.-]+\/[\w.-]+\/releases\?/, trimReleases],
  [/^repos\/[\w.-]+\/[\w.-]+\/readme$/, (html, path) => shotsFrom(html, path.split('/').slice(1, 3).join('/'))],
  [/^repos\/[\w.-]+\/[\w.-]+$/, trimRepo],
];

// accept: 'application/vnd.github.html+json' asks for a README rendered as HTML (its pictures already go through GitHub's image proxy)
export async function gh(path, fresh = 10 * 60e3, accept = 'application/vnd.github+json') {
  const key = 'gh:' + path;
  let hit = null;
  try { hit = JSON.parse(localStorage.getItem(key)); } catch { /* nothing kept */ }
  if (hit && Date.now() - hit.at < fresh) return hit.data;
  let r;
  try { r = await fetch(API + path, { headers: { Accept: accept } }); }
  catch { if (hit) return hit.data; throw new Error('Can’t reach GitHub. Check your internet connection and try again.'); }
  if (r.headers.has('x-ratelimit-remaining')) { rate.left = +r.headers.get('x-ratelimit-remaining'); rate.reset = +r.headers.get('x-ratelimit-reset') * 1000; }
  if ((r.status === 403 || r.status === 429) && (rate.left === 0 || r.headers.has('retry-after'))) {
    if (hit) return hit.data;
    const at = new Date(rate.reset || Date.now() + 60e3).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    throw new Error(`GitHub’s free limit for your network is used up for now (60 project checks an hour, 10 searches a minute). Try again at ${at}.`);
  }
  if (r.status === 404) throw new Error('GitHub can’t find that project.');
  if (r.status === 422) throw new Error('GitHub couldn’t run that search. Try other words.');
  if (!r.ok) throw new Error(`GitHub answered with an error (${r.status}). Try again in a moment.`);
  const body = accept.includes('html') ? await r.text() : await r.json();
  const data = (TRIM.find(([re]) => re.test(path))?.[1] || (x => x))(body, path);
  keep(key, { at: Date.now(), data });
  return data;
}

function keep(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); }
  catch { // storage full: forget older answers, try once more
    for (const k of Object.keys(localStorage)) if (k.startsWith('gh:')) localStorage.removeItem(k);
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* fine: just not cached */ }
  }
}

const unescape = s => s.replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, '\'').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
// Only GitHub's own servers, so a visitor's device talks to nobody else (outside pictures come through camo, GitHub's proxy).
const GITHUB_IMG = /^https:\/\/(camo|raw|user-images|private-user-images|objects)\.githubusercontent\.com\/|^https:\/\/github\.com\/(user-attachments\/assets\/|[\w.-]+\/[\w.-]+\/(raw|blob)\/)/;
const NOT_A_SCREEN = /badge|shields\.io|badgen|travis-ci|circleci|codecov|coveralls|sonarcloud|repology|contrib\.rocks|star-history|starchart|opencollective|ko-fi|buymeacoffee|liberapay|patreon|sponsor|backers|discord|twitter|reddit|mastodon|telegram\.(me|org)|weblate|crowdin|translat|logo|icon|avatar|emoji|banner|qr-?code|get-it-on|download-on|google-play|app-?store|f-?droid|flathub|snapcraft|winget|chocolatey|homebrew|\/actions\/|\/workflows\//i;
const LOOKS_LIKE_A_SCREEN = /screen|shot|preview|demo|window|interface|gallery|showcase|light|dark/i;
// The screenshots in a README rendered by GitHub: up to 8, most likely ones first. Badges, logos and tiny pictures are left out.
export function shotsFrom(html, full) {
  const out = [];
  for (const [tag] of String(html).matchAll(/<img\b[^>]*>/gi)) {
    const at = n => unescape(tag.match(new RegExp(`\\s${n}="([^"]*)"`, 'i'))?.[1] || '');
    const canon = at('data-canonical-src') || at('src'), alt = at('alt'), w = parseInt(at('width')) || 0, ht = parseInt(at('height')) || 0;
    if (!at('src') || /\.svg(\?|#|$)/i.test(canon) || (w && w < 160) || (ht && ht < 120) || NOT_A_SCREEN.test(`${canon} ${alt}`)) continue;
    let src;
    try { src = new URL(at('src'), `https://raw.githubusercontent.com/${full}/HEAD/`).href; } catch { continue; }
    if (GITHUB_IMG.test(src) && !out.some(s => s.src === src)) out.push({ src, alt });
  }
  return out.sort((a, b) => LOOKS_LIKE_A_SCREEN.test(b.alt + b.src) - LOOKS_LIKE_A_SCREEN.test(a.alt + a.src)).slice(0, 8);
}

// A release's notes as a few plain lines for "What's new": [{ text, item? , head? }]. Never HTML: shown as text only.
export function notesFrom(md) {
  const out = [];
  for (let line of String(md || '').replace(/<!--[\s\S]*?-->/g, '').split(/\r?\n/)) {
    line = line.replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/<[^>]*>/g, '')
      .replace(/\s+by @[\w-]+ in https:\/\/\S+$/, '').replace(/\*\*|__|`|~~/g, '').trim();
    if (!line || /^(full changelog|-{3,}|\*{3,}|_{3,})/i.test(line) || /^https?:\/\/\S+$/.test(line)) continue;
    const head = /^#{1,6}\s/.test(line), item = /^([-*+]|\d+[.)])\s/.test(line);
    const text = unescape(line.replace(/^#{1,6}\s+|^([-*+]|\d+[.)])\s+/, ''));
    if (text) out.push({ text: text.length > 160 ? `${text.slice(0, 157)}…` : text, ...(item && { item: 1 }), ...(head && { head: 1 }) });
    if (out.length >= 10) break;
  }
  return out;
}
