// RightFile's screens: search GitHub, open a project, get the file that fits this device.
import { check, OS_NAMES, CHIPS, deviceName, deviceNoun } from './match.js';
import { detectDevice } from './device.js';
import { gh } from './github.js';

const main = document.getElementById('main');
const h = (tag, props = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'class') e.className = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...kids.flat(Infinity).filter(x => x != null && x !== false));
  return e;
};
const https = u => (/^https:\/\//i.test(u || '') ? u : null);
const size = b => (b >= 1e9 ? `${(b / 1e9).toFixed(1)} GB` : b >= 1e6 ? `${Math.round(b / 1e6)} MB` : `${Math.max(1, Math.round(b / 1e3))} KB`);
const date = s => (s ? new Date(s).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '');
const avatar = (u, px) => https(u) && `${u}${u.includes('?') ? '&' : '?'}s=${px * 2}`;

// ---- the device: detected, or what the person picked ----
let auto, device;
const picked = () => { try { return JSON.parse(localStorage.getItem('device')); } catch { return null; } };
function gpuName() { // only asked on Macs, whose browsers otherwise hide the chip
  try {
    const gl = document.createElement('canvas').getContext('webgl'), ext = gl?.getExtension('WEBGL_debug_renderer_info');
    return String(gl?.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '');
  } catch { return ''; }
}
const deviceBtn = document.getElementById('device'), dialog = document.getElementById('device-dialog');
function showDevice() {
  deviceBtn.textContent = `${deviceName(device)}${device.sure || picked() ? '' : '?'}`;
  deviceBtn.title = picked() ? 'Chosen by you. Tap to change.' : device.sure ? 'Detected. Tap to change.' : 'Best guess. Tap to check it.';
}
deviceBtn.onclick = () => {
  const os = dialog.querySelector('[name=os]'), chip = dialog.querySelector('[name=chip]');
  const fill = () => chip.replaceChildren(...Object.entries(CHIPS[os.value]).map(([k, l]) => h('option', { value: k, selected: k === device.arch }, l)));
  os.replaceChildren(...Object.entries(OS_NAMES).map(([k, l]) => h('option', { value: k, selected: k === device.os }, l)));
  os.onchange = fill; fill();
  dialog.querySelector('.guess').textContent = `Detected: ${deviceName(auto)}${auto.sure ? '' : ' (a guess: your browser doesn’t say exactly)'}.`;
  dialog.returnValue = ''; // Esc keeps the last value otherwise
  dialog.showModal();
};
dialog.onclose = () => {
  const v = dialog.returnValue;
  if (v === 'save') {
    device = { os: dialog.querySelector('[name=os]').value, arch: dialog.querySelector('[name=chip]').value, sure: true };
    localStorage.setItem('device', JSON.stringify(device));
  } else if (v === 'auto') { localStorage.removeItem('device'); device = auto; }
  else return;
  showDevice(); route();
};

// ---- home: search and shelves ----
const SHELVES = [
  ['Popular', { android: 'topic:android-app', ios: 'topic:ios-app', macos: 'topic:macos-app' }], // others: desktop apps
  ['Notes', 'topic:note-taking'], ['Music', 'topic:music-player'], ['Video', 'topic:video-player'],
  ['Passwords', 'topic:password-manager'], ['File sharing', 'topic:file-sharing'], ['Privacy', 'topic:privacy'],
];
const shelfQuery = name => { const q = SHELVES.find(([n]) => n === name)?.[1] ?? SHELVES[0][1]; return typeof q === 'string' ? q : q[device.os] || 'topic:desktop-app'; };
const known = new Map(); // projects seen in results: opening one costs no extra request
let lastList = '#/';

function home(params) {
  lastList = location.hash || '#/';
  const text = params.get('q') || '', shelf = text ? '' : params.get('shelf') || 'Popular';
  const input = h('input', { type: 'search', name: 'q', value: text, placeholder: 'Search open-source apps', 'aria-label': 'Search open-source apps on GitHub', enterkeyhint: 'search' });
  const form = h('form', { class: 'search', role: 'search', onsubmit: e => { e.preventDefault(); const t = input.value.trim(); if (t) location.hash = `#/?${new URLSearchParams({ q: t })}`; } },
    input, h('button', { type: 'submit' }, 'Search'));
  const chips = h('nav', { class: 'chips', 'aria-label': 'Shelves' }, SHELVES.map(([name]) =>
    h('a', { class: `chip${name === shelf ? ' on' : ''}`, href: `#/?${new URLSearchParams({ shelf: name })}`, 'aria-current': name === shelf ? 'page' : null }, name)));
  const results = h('div', { class: 'results' });
  main.replaceChildren(
    h('section', { class: 'intro' }, h('h1', { tabindex: '-1' }, 'Open-source apps, the right download'),
      h('p', {}, `Find an app on GitHub and get the file that fits your ${deviceNoun(device.os)}. Simple rules on your device decide it: no account, no tracking.`)),
    form, chips, results);
  search(text ? `${text} in:name,description,topics archived:false` : `${shelfQuery(shelf)} stars:>300 archived:false -topic:awesome-list -topic:awesome`, !text, results, 1);
}
async function search(q, byStars, box, page) {
  const wait = box.appendChild(h('p', { class: 'status', role: 'status' }, 'Searching GitHub…'));
  try {
    const r = await gh(`search/repositories?${new URLSearchParams({ q, ...(byStars && { sort: 'stars', order: 'desc' }), per_page: 20, page })}`);
    wait.remove();
    if (!r.items.length && page === 1) return box.append(h('p', { class: 'status' }, 'Nothing found. Try other words, like “photo editor” or “podcast”.'));
    for (const it of r.items) { known.set(it.full.toLowerCase(), it); box.append(card(it)); }
    if (page * 20 < Math.min(r.total, 1000)) {
      const more = h('button', { class: 'more', type: 'button', onclick: () => { more.remove(); search(q, byStars, box, page + 1); } }, 'Show more');
      box.append(more);
    }
  } catch (e) { wait.replaceWith(problem(e)); }
}
const card = it => {
  const [owner, name] = it.full.split('/');
  return h('a', { class: 'card', href: `#/${it.full}` },
    h('img', { class: 'avatar', src: avatar(it.avatar, 48), alt: '', width: 48, height: 48, loading: 'lazy' }),
    h('span', { class: 'card-text' }, h('strong', {}, name), h('span', { class: 'by' }, ` by ${owner}`),
      it.description && h('span', { class: 'desc' }, it.description),
      h('small', {}, [`★ ${it.stars.toLocaleString()}`, it.language, it.archived && 'archived'].filter(Boolean).join(' · '))));
};
const problem = e => h('p', { class: 'problem', role: 'alert' }, e.message);

// ---- one project: the verdict and the download ----
const TITLE = { yes: '✓ Works on your', maybe: '⚠ Might work on your', no: '✕ Not available for your' };
const HINT = {
  exe: 'If Windows SmartScreen warns you, choose “More info” → “Run anyway”, but only for projects you trust.',
  msi: 'If Windows SmartScreen warns you, choose “More info” → “Run anyway”, but only for projects you trust.',
  msix: 'Open it to install it with Windows’ App Installer.',
  dmg: 'Open it and drag the app into Applications. If macOS says it can’t check the app: System Settings → Privacy & Security → Open Anyway.',
  pkg: 'Open it to run the installer. If macOS blocks it: System Settings → Privacy & Security → Open Anyway.',
  appimage: 'Allow the file to run as a program (right-click → Properties → Permissions), then open it.',
  deb: 'Open it with your software center to install it.',
  rpm: 'Open it with your software center to install it.',
  apk: 'Android asks once to allow installs from your browser. Allow it for this download.',
  archive: 'Unpack it, then open the program inside.',
};
const GROUPS = [...Object.entries(OS_NAMES), [null, 'Other files']];

async function project(full) {
  main.replaceChildren(h('p', { class: 'status', role: 'status' }, 'Checking the downloads for your device…'));
  let meta = known.get(full.toLowerCase()), releases;
  try { [meta, releases] = await Promise.all([meta || gh(`repos/${full}`), gh(`repos/${full}/releases?per_page=10`)]); }
  catch (e) { return main.replaceChildren(backLink(), problem(e)); }
  known.set(full.toLowerCase(), meta);
  const r = check(releases, device, { homepage: meta.homepage });
  const site = https(meta.homepage) && !/^https:\/\/(github\.com|apps\.apple\.com|play\.google\.com|f-droid\.org|testflight\.apple\.com)\b/.test(meta.homepage) && meta.homepage;
  const [owner, name] = meta.full.split('/');
  const fileLink = (f, cls = 'file') => h('a', { class: cls, href: https(f.url), rel: 'noopener' },
    h('span', { class: 'fname' }, f.name), h('span', { class: 'fsize' }, f.size ? size(f.size) : ''), f.fit === 'maybe' && h('span', { class: 'tag' }, 'might work'));
  document.title = `${name} · RightFile`;
  main.replaceChildren(...[ // the DOM turns `false` into text, so drop empty sections first
    backLink(),
    h('header', { class: 'project' },
      h('img', { class: 'avatar big', src: avatar(meta.avatar, 64), alt: '', width: 64, height: 64 }),
      h('div', {}, h('h1', { tabindex: '-1' }, name), h('p', { class: 'by' }, `by ${owner}`),
        meta.description && h('p', { class: 'desc' }, meta.description),
        h('p', { class: 'facts' }, [`★ ${meta.stars.toLocaleString()}`, meta.license && meta.license !== 'NOASSERTION' && `${meta.license} license`,
          meta.archived && 'no longer maintained', meta.pushed && `updated ${date(meta.pushed)}`].filter(Boolean).join(' · ')),
        h('p', { class: 'links' }, h('a', { href: https(meta.url), target: '_blank', rel: 'noopener' }, 'GitHub ↗'), site && h('a', { href: site, target: '_blank', rel: 'noopener' }, 'Website ↗')))),
    h('section', { class: `verdict v-${r.fit}`, 'aria-live': 'polite' },
      h('h2', {}, `${TITLE[r.fit]} ${deviceNoun(device.os)}`),
      r.reasons.map(x => h('p', {}, x)),
      r.best && [
        fileLink(r.best, 'download'),
        h('p', { class: 'version' }, [r.release.name || r.release.tag, r.release.published && date(r.release.published)].filter(Boolean).join(' · ')),
        HINT[r.best.kind] && h('p', { class: 'hint' }, HINT[r.best.kind])],
      r.store && h('a', { class: r.best ? 'store' : 'download', href: https(r.store.url), target: '_blank', rel: 'noopener' }, `${r.store.label} ↗`)),
    r.others.length > 0 && h('section', { class: 'more-files' }, h('h2', {}, 'Other files for your device'), r.others.map(f => fileLink(f))),
    r.files.length > 0 && h('details', { class: 'all-files' },
      h('summary', {}, `All files in ${r.release?.tag || 'this release'} (${r.files.length})`),
      GROUPS.map(([os, label]) => { const fs = r.files.filter(f => (f.os in OS_NAMES ? f.os : null) === os); return fs.length > 0 && [h('h3', {}, label), fs.map(f => fileLink(f))]; })),
    h('p', { class: 'links' }, h('a', { href: https(`${meta.url}/releases`), target: '_blank', rel: 'noopener' }, 'All releases on GitHub ↗'))].filter(Boolean));
  main.querySelector('h1').focus({ preventScroll: true }); // shown after route() ran, so focus it here
}
const backLink = () => h('a', { class: 'back', href: lastList }, '← Back');

// ---- routing: #/?q=… or #/?shelf=… (home), #/owner/repo (a project) ----
function route() {
  const m = location.hash.match(/^#\/([\w.-]+)\/([\w.-]+)\/?$/);
  if (m) project(`${m[1]}/${m[2]}`);
  else { document.title = 'RightFile · the right download for your device'; home(new URLSearchParams(location.hash.split('?')[1] || '')); }
  main.querySelector('h1')?.focus({ preventScroll: true });
  scrollTo(0, 0);
}
addEventListener('hashchange', route);

auto = await detectDevice(navigator, /Macintosh/.test(navigator.userAgent) ? gpuName() : '');
device = picked() || auto;
showDevice();
route();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
