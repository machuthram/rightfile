// RightFile's screens: browse the catalog or search GitHub, open a project, get the file that fits this device.
import { check, decode, OS_NAMES, CHIPS, deviceName, deviceNoun } from './match.js';
import { detectDevice } from './device.js';
import { gh } from './github.js';
import { loadCatalog, SHELVES, shelfQuery, DEVICES, fitOn, systemsOf, SITE } from './catalog.js';
import { icon } from './icons.js';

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
const size = b => (b >= 1e9 ? `${(b / 1e9).toFixed(1)}\u00a0GB` : b >= 1e6 ? `${Math.round(b / 1e6)}\u00a0MB` : `${Math.max(1, Math.round(b / 1e3))}\u00a0KB`);
// RightFile's owner asked not to show their GitHub photo or username anywhere: the app icon stands in for the photo,
// their projects show no owner line, and RightFile's own page is #/app.
const ME = /\/u\/71177656\?/, MINE = /^machuthram\//i, SELF = 'machuthram/rightfile';
const pageOf = full => `#/${full.toLowerCase() === SELF ? 'app' : full}`;
const avatar = (u, px) => (ME.test(u) ? 'icons/icon.svg' : https(u) && `${u}${u.includes('?') ? '&' : '?'}s=${px * 2}`);
const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format;
const relative = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
const ago = s => {
  const d = (new Date(s) - Date.now()) / 864e5; // days, negative = past
  return d > -1 ? 'today' : d > -30 ? relative.format(Math.round(d), 'day') : d > -365 ? relative.format(Math.round(d / 30.4), 'month') : relative.format(Math.round(d / 365.25), 'year');
};
const fullDate = s => new Date(s).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
const lists = new Intl.ListFormat('en', { type: 'conjunction' }), and = xs => lists.format(xs);
const external = (href, ...kids) => h('a', { href: https(href), target: '_blank', rel: 'noopener' }, ...kids, icon('external'));
const problem = (e, retry) => h('div', { class: 'problem', role: 'alert' }, h('p', {}, e.message), retry && h('button', { class: 'button secondary', type: 'button', onclick: retry }, 'Try again'));

// ---- the device: detected, or what the person picked ----
let auto, device;
const picked = () => { try { return JSON.parse(localStorage.getItem('device')); } catch { return null; } };
const noun = () => deviceNoun(device.os);
function gpuName() { // only asked on Macs, whose browsers otherwise hide the chip
  try {
    const gl = document.createElement('canvas').getContext('webgl'), ext = gl?.getExtension('WEBGL_debug_renderer_info');
    return String(gl?.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '');
  } catch { return ''; }
}
const deviceBtn = document.getElementById('device'), dialog = document.getElementById('device-dialog');
function showDevice() {
  const guess = !device.sure && !picked();
  deviceBtn.replaceChildren(icon(device.os === 'android' || device.os === 'ios' ? 'phone' : 'laptop'),
    h('span', { class: 'sr' }, 'Your device: '), h('span', { class: 'device-name' }, `${deviceName(device)}${guess ? '?' : ''}`));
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

// ---- search, in the top bar on every screen ----
const searchForm = document.getElementById('search'), searchBox = searchForm.elements.q;
searchForm.onsubmit = e => {
  e.preventDefault();
  const t = searchBox.value.trim(), next = `#/?${new URLSearchParams({ q: t })}`;
  if (t) { if (location.hash === next) route(); else location.hash = next; }
};

// ---- the catalog: shelves built once a day, with which devices each app has a file for ----
const known = new Map(); // projects already seen: opening one costs no extra request
let cat = null;
const catalog = loadCatalog().then(c => {
  if (c?.devices?.join() !== DEVICES.join()) return null; // made by another version of the rules
  for (const a of Object.values(c.apps)) known.set(a.full.toLowerCase(), a);
  return (cat = c);
});
const fit = app => fitOn(app, device); // 'yes' | 'maybe' | 'no' | null
const SYSTEMS = { windows: 'Windows', macos: 'Mac', linux: 'Linux', android: 'Android', ios: 'iPhone' };
let renders = 0; // a screen still loading must not draw over the one the person moved on to
let lastList = '#/';

// A file name taken apart, each part labelled with what it says, and the parts that match this device marked.
function decoder(name) {
  const chip = a => a === device.arch || a === 'any';
  const ok = p => ((p.role === 'os' || p.role === 'kind') && p.os === device.os && (!p.arch || chip(p.arch))) || (p.role === 'arch' && chip(p.arch));
  const parts = decode(name);
  let n = 0;
  return h('figure', { class: 'decoder' },
    h('div', { class: 'parts', 'aria-hidden': 'true', translate: 'no' }, parts.map(p => {
      if (!p.label) return h('span', { class: 'bit' }, p.text);
      const el = h('span', { class: `part${ok(p) ? ' ok' : ''}` }, h('span', { class: 'bit' }, p.text), h('span', { class: 'label' }, ok(p) && icon('check'), p.label.replace(/-/g, '\u2011')));
      el.style.setProperty('--i', n++);
      return el;
    })),
    h('figcaption', { class: 'sr' }, `How the file name ${name} reads: ${and(parts.filter(p => p.label && p.role !== 'name')
      .map(p => `${p.text} means ${p.label}${ok(p) ? ' (matches yours)' : ''}`))}.`));
}

function plates(app) {
  const f = fit(app), others = systemsOf(app).filter(s => s !== device.os);
  return h('ul', { class: 'plates', 'aria-label': 'Runs on' },
    (f === 'yes' || f === 'maybe') && h('li', { class: `plate ${f === 'yes' ? 'yours' : 'maybe'}` }, icon(f === 'yes' ? 'check' : 'alert'), SYSTEMS[device.os],
      h('span', { class: 'sr' }, f === 'yes' ? ' (yours)' : ' (might work on yours)')),
    others.map(s => h('li', { class: 'plate' }, SYSTEMS[s])));
}

function card(it, level = 'h3') { // level: the heading level under the list's own heading
  const [owner, name] = it.full.split('/'), app = cat?.apps[it.full];
  return h('article', { class: 'card' },
    h('img', { class: 'avatar', src: avatar(it.avatar, 48), alt: '', width: 48, height: 48, loading: 'lazy' }),
    h('div', { class: 'card-body' },
      h(level, { class: 'card-title' }, h('a', { href: pageOf(it.full), translate: 'no' }, name)),
      !MINE.test(it.full) && h('p', { class: 'owner', translate: 'no' }, owner),
      it.description && h('p', { class: 'desc' }, it.description),
      app ? plates(app) : h('p', { class: 'unknown' }, `Open it to see if it runs on your ${noun()}.`),
      h('p', { class: 'meta' },
        h('span', {}, icon('star'), compact(it.stars), h('span', { class: 'sr' }, ' stars')),
        app?.tag && h('span', { class: 'version' }, icon('tag'), h('span', { class: 'sr' }, 'Version '), h('span', { class: 'tag-name', translate: 'no' }, app.tag)),
        (app?.released || it.pushed) && h('span', {}, icon('clock'), app?.released ? `Released ${ago(app.released)}` : `Updated ${ago(it.pushed)}`))));
}

const PAGE = 24;
function fill(grid, items, level, from = 0) {
  grid.append(...items.slice(from, from + PAGE).map(it => card(it, level)));
  if (items.length <= from + PAGE) return;
  const more = h('button', { class: 'button secondary more', type: 'button', onclick: () => {
    more.remove(); fill(grid, items, level, from + PAGE); grid.children[from + PAGE]?.querySelector('a')?.focus();
  } }, `Show ${Math.min(PAGE, items.length - from - PAGE)} more`);
  grid.append(more);
}

// ---- home: the pick of the day and the shelves; #/?shelf=… is one shelf ----
// Popular: the most-starred app of every shelf, then the next of each, and so on, so no one kind of app fills the front page.
function popular(c) {
  const out = [], seen = new Set();
  for (let batch = [null]; batch.length;) {
    batch = c.shelves.map(([, l]) => l.find(f => c.apps[f] && !seen.has(f))).filter(f => f && !seen.has(f) && seen.add(f)).map(f => c.apps[f]);
    out.push(...batch.sort((a, b) => b.stars - a.stars));
  }
  return out;
}
const POPULAR = { android: 'topic:android-app', ios: 'topic:ios-app', macos: 'topic:macos-app' }; // without the catalog; others: desktop apps

function pick(c) {
  const i = c.devices.indexOf(`${device.os}/${device.arch}`), all = c.featured.filter(f => f.files[i] && c.apps[f.full]);
  if (!all.length) return null;
  const f = all[Math.floor(Date.now() / 864e5) % all.length], app = c.apps[f.full], [owner, name] = f.full.split('/');
  return h('article', { class: 'pick', 'aria-labelledby': 'pick-name' },
    h('a', { class: 'pick-shot', href: `#/${f.full}`, tabindex: '-1', 'aria-hidden': 'true' },
      h('img', { src: https(f.shot), alt: '', decoding: 'async', onerror: e => e.target.closest('a').remove() })),
    h('div', { class: 'pick-body' },
      h('div', { class: 'pick-id' }, h('img', { class: 'avatar', src: avatar(app.avatar, 44), alt: '', width: 44, height: 44 }),
        h('div', {}, h('h2', { id: 'pick-name', translate: 'no' }, name), h('p', { class: 'owner' }, `by ${owner}`))),
      app.description && h('p', { class: 'desc' }, app.description),
      h('p', { class: 'pick-file' }, `The file for your ${noun()}`),
      decoder(f.files[i]),
      h('a', { class: 'button primary', href: `#/${f.full}` }, `Get ${name}`)));
}

async function home(params) {
  const mine = renders, shelf = SHELVES.some(([n]) => n === params.get('shelf')) ? params.get('shelf') : '';
  lastList = location.hash || '#/';
  document.title = shelf ? `${shelf} apps on RightFile` : 'RightFile: open-source apps, the right download for your device';
  const slot = h('div', { class: 'pick-slot' });
  const title = h(shelf ? 'h1' : 'h2', { id: 'shelf-title', tabindex: shelf ? '-1' : null }, shelf || 'Popular');
  const section = h('section', { class: 'shelf', 'aria-labelledby': 'shelf-title' }, h('div', { class: 'shelf-head' }, title),
    h('p', { class: 'status', role: 'status' }, 'Loading apps…'));
  main.replaceChildren(
    !shelf && h('section', { class: 'hero' }, h('div', { class: 'hero-text' },
      h('h1', { tabindex: '-1' }, `Every open-source app on GitHub, with the right file for your ${noun()}.`),
      h('p', {}, 'RightFile reads each project’s downloads and picks the one made for your system and chip. Plain rules that run on your device: no account, nothing tracked.')), slot),
    h('nav', { class: 'shelves', 'aria-label': 'Shelves' }, ['Popular', ...SHELVES.map(([n]) => n)].map(n =>
      h('a', { href: n === 'Popular' ? '#/' : `#/?${new URLSearchParams({ shelf: n })}`, 'aria-current': n === (shelf || 'Popular') ? 'page' : null }, n))),
    section);

  const c = await catalog;
  if (mine !== renders) return;
  const grid = h('div', { class: 'grid' }), level = shelf ? 'h2' : 'h3';
  if (!c) { // no catalog (offline on first visit, or not built yet): the same shelves, searched live
    slot.remove();
    section.lastChild.replaceWith(grid);
    return search(shelfQuery(SHELVES.find(([n]) => n === shelf)?.[1] || POPULAR[device.os] || 'topic:desktop-app'), true, grid, 1, { level });
  }
  slot.replaceWith(pick(c) || '');
  const apps = shelf ? (c.shelves.find(([n]) => n === shelf)?.[1] || []).map(f => c.apps[f]).filter(Boolean) : popular(c);
  const fits = apps.filter(a => fit(a) === 'yes' || fit(a) === 'maybe').sort((a, b) => (fit(b) === 'yes') - (fit(a) === 'yes'));
  const count = h('p', { class: 'count', role: 'status' });
  const box = h('input', { type: 'checkbox', checked: (localStorage.getItem('onlyMine') ?? (device.os === 'ios' ? '0' : '1')) === '1', onchange: () => { localStorage.setItem('onlyMine', box.checked ? '1' : '0'); show(); } });
  function show() {
    count.textContent = box.checked ? `${fits.length} of ${apps.length} apps have a file for your ${noun()}.` : `${apps.length} apps, ${fits.length} with a file for your ${noun()}.`;
    grid.replaceChildren();
    fill(grid, box.checked ? fits : apps, level);
    if (!grid.children.length) grid.append(h('p', { class: 'status' }, `None of these has a file for your ${noun()} yet. Turn off the filter to see them all.`));
  }
  section.lastChild.replaceWith(h('div', { class: 'shelf-tools' }, count, h('label', { class: 'only' }, box, `Only apps with a file for your ${noun()}`)), grid);
  show();
}

// ---- search: #/?q=… (words) or #/?q=topic:… (a GitHub topic) ----
async function results(q) {
  const mine = renders, topic = /^topic:([\w-]+)$/i.exec(q)?.[1]?.toLowerCase();
  lastList = location.hash;
  document.title = `${topic ? `Apps tagged ${topic}` : `Apps for ${q}`} on RightFile`;
  const head = h('section', { class: 'shelf' }, h('div', { class: 'shelf-head' }, h('h1', { tabindex: '-1' }, topic ? `Apps tagged “${topic}”` : `Apps for “${q}”`)));
  main.replaceChildren(head);
  const c = await catalog;
  if (mine !== renders) return;
  const words = q.toLowerCase().split(/\s+/), rank = a => ({ yes: 2, maybe: 1 })[fit(a)] || 0;
  const hits = !c ? [] : Object.values(c.apps).filter(a => topic ? a.topics?.includes(topic)
    : words.every(w => `${a.full} ${a.description || ''} ${a.topics?.join(' ') || ''}`.toLowerCase().includes(w))).sort((a, b) => rank(b) - rank(a) || b.stars - a.stars);
  const grid = h('div', { class: 'grid' }), found = h('div', { class: 'grid' });
  if (hits.length) {
    const yours = hits.filter(a => rank(a)).length;
    head.append(h('p', { class: 'count' }, `${hits.length} with ready-made downloads, ${yours} of them for your ${noun()}.`), found);
    fill(found, hits, 'h2');
  }
  main.append(h('section', { class: 'shelf', 'aria-labelledby': hits.length ? 'more-title' : null }, hits.length > 0 && h('h2', { id: 'more-title' }, 'More on GitHub'), grid));
  search(topic ? `topic:${topic} archived:false` : `${q} in:name,description,topics archived:false`, !!topic, grid, 1,
    { skip: new Set(hits.map(a => a.full)), level: hits.length ? 'h3' : 'h2' });
}
async function search(q, byStars, grid, page, { skip = new Set(), level = 'h3' } = {}) {
  const wait = grid.appendChild(h('p', { class: 'status', role: 'status' }, 'Searching GitHub…')), first = grid.querySelectorAll('.card').length;
  try {
    const r = await gh(`search/repositories?${new URLSearchParams({ q, ...(byStars && { sort: 'stars', order: 'desc' }), per_page: 20, page })}`);
    wait.remove();
    const items = r.items.filter(it => !skip.has(it.full));
    if (!r.items.length && page === 1) return grid.append(h('p', { class: 'status' }, skip.size ? 'Nothing more on GitHub.' : 'Nothing found. Try other words, like “photo editor” or “podcast”.'));
    for (const it of items) known.set(it.full.toLowerCase(), it);
    grid.append(...items.map(it => card(it, level)));
    if (page > 1) grid.querySelectorAll('.card')[first]?.querySelector('a')?.focus();
    if (page * 20 < Math.min(r.total, 1000)) {
      const more = h('button', { class: 'button secondary more', type: 'button', onclick: () => { more.remove(); search(q, byStars, grid, page + 1, { skip, level }); } }, 'Show more');
      grid.append(more);
    }
  } catch (e) { const p = problem(e, () => { p.remove(); search(q, byStars, grid, page, { skip, level }); }); wait.replaceWith(p); }
}

// ---- one project: the verdict, the download and what it is ----
const VERDICT = { yes: ['check', 'Fits your'], maybe: ['alert', 'Might work on your'], no: ['x', 'Not available for your'] };
const SMARTSCREEN = 'If Windows SmartScreen warns you, choose “More info”, then “Run anyway”, but only for projects you trust.';
const HINT = {
  exe: SMARTSCREEN, msi: SMARTSCREEN,
  msix: 'Open it to install it with Windows’ App Installer.',
  dmg: 'Open it and drag the app into Applications. If macOS says it can’t check the app, open System Settings, then Privacy & Security, and choose Open Anyway.',
  pkg: 'Open it to run the installer. If macOS blocks it, open System Settings, then Privacy & Security, and choose Open Anyway.',
  appimage: 'Allow the file to run as a program (right-click it, open Properties, then Permissions), then open it.',
  deb: 'Open it with your software center to install it.',
  rpm: 'Open it with your software center to install it.',
  apk: 'Android asks once to allow installs from your browser. Allow it for this download.',
  archive: 'Unpack it, then open the program inside.',
};
const GROUPS = [...Object.entries(OS_NAMES), [null, 'Other files']];
const fileLink = f => h('a', { class: 'file', href: https(f.url), rel: 'noopener' }, icon('download'),
  h('span', { class: 'fname mono', translate: 'no' }, f.name), h('span', { class: 'fsize' }, f.size ? size(f.size) : ''), f.fit === 'maybe' && h('span', { class: 'might' }, 'might work'));
const backLink = () => h('a', { class: 'back', href: lastList }, icon('back'), 'Back');
function notes(lines) { // release notes as plain text: headings, paragraphs and lists, never HTML
  const out = [];
  let ul = null;
  for (const l of lines) {
    if (l.item) { if (!ul) out.push(ul = h('ul', {})); ul.append(h('li', {}, l.text)); continue; }
    ul = null;
    out.push(h(l.head ? 'h3' : 'p', {}, l.text));
  }
  return out;
}
function badge(full) {
  const code = `[![Get it on RightFile](${SITE}badge.svg)](${SITE}${pageOf(full)})`, said = h('span', { class: 'said', role: 'status' });
  return h('details', { class: 'badge-box' },
    h('summary', {}, 'Is this your project? Add a download badge'),
    h('p', {}, 'Put this in your README. The badge opens this page, which gives each visitor the file for their own device.'),
    h('img', { src: 'badge.svg', alt: 'Get it on RightFile', width: 156, height: 44 }),
    h('pre', { translate: 'no' }, h('code', {}, code)),
    h('p', { class: 'copy-row' }, h('button', { class: 'button secondary', type: 'button', onclick: async () => {
      try { await navigator.clipboard.writeText(code); said.textContent = 'Copied.'; } catch { said.textContent = 'Couldn’t copy. Select the text above and copy it.'; }
    } }, icon('copy'), 'Copy'), said));
}

async function project(full) {
  const mine = renders;
  main.replaceChildren(h('p', { class: 'status', role: 'status' }, 'Checking the downloads for your device…'));
  const rels = gh(`repos/${full}/releases?per_page=10`);
  rels.catch(() => {}); // handled below, after the catalog says whether the project is known
  await catalog;
  let meta = known.get(full.toLowerCase()), releases;
  try { [meta, releases] = await Promise.all([meta || gh(`repos/${full}`), rels]); }
  catch (e) { if (mine === renders) main.replaceChildren(backLink(), problem(e, route)); return; }
  if (mine !== renders) return;
  known.set(full.toLowerCase(), meta);
  const r = check(releases, device, { homepage: meta.homepage }), [owner, name] = meta.full.split('/'), repo = `https://github.com/${meta.full}`;
  const site = https(meta.homepage) && !/^https:\/\/(github\.com|apps\.apple\.com|play\.google\.com|f-droid\.org|testflight\.apple\.com)\b/.test(meta.homepage) && meta.homepage;
  const [mark, words] = VERDICT[r.fit], shots = h('section', { class: 'shots', 'aria-labelledby': 'shots-title', hidden: true });
  document.title = `${name} on RightFile`;
  main.replaceChildren(h('div', { class: 'app' }, backLink(),
    h('header', { class: 'app-head' },
      h('img', { class: 'avatar', src: avatar(meta.avatar, 72), alt: '', width: 72, height: 72 }),
      h('div', { class: 'app-id' },
        h('h1', { tabindex: '-1', translate: 'no' }, name),
        !MINE.test(meta.full) && h('p', { class: 'owner' }, `by ${owner}`),
        meta.description && h('p', { class: 'desc' }, meta.description),
        h('ul', { class: 'facts' },
          h('li', {}, icon('star'), `${meta.stars.toLocaleString('en')} stars`),
          meta.forks != null && h('li', {}, icon('fork'), `${meta.forks.toLocaleString('en')} forks`),
          meta.license && meta.license !== 'NOASSERTION' && h('li', {}, icon('scale'), `${meta.license} license`),
          meta.language && h('li', {}, icon('code'), meta.language),
          meta.pushed && h('li', {}, icon('clock'), `Updated ${ago(meta.pushed)}`),
          meta.archived && h('li', { class: 'warn' }, icon('alert'), 'No longer maintained')),
        h('p', { class: 'links' }, external(repo, 'Source code'), site && external(site, 'Website')))),
    h('aside', { class: `get v-${r.fit}`, 'aria-labelledby': 'verdict' },
      h('h2', { id: 'verdict' }, icon(mark), `${words} ${noun()}`),
      r.reasons.map(x => h('p', { class: 'reason' }, x)),
      r.best && [
        h('a', { class: 'button primary download', href: https(r.best.url), rel: 'noopener' }, icon('download'), `Download ${name}`,
          r.best.size > 0 && h('span', { class: 'size' }, size(r.best.size))),
        decoder(r.best.name),
        HINT[r.best.kind] && h('p', { class: 'hint' }, HINT[r.best.kind])],
      r.store && h('a', { class: `button ${r.best ? 'secondary' : 'primary'}`, href: https(r.store.url), target: '_blank', rel: 'noopener' }, r.store.label, icon('external')),
      r.release && h('dl', { class: 'release' },
        h('dt', {}, 'Version'), h('dd', { translate: 'no' }, r.release.tag),
        r.release.published && [h('dt', {}, 'Released'), h('dd', {}, h('time', { datetime: r.release.published, title: fullDate(r.release.published) }, ago(r.release.published)))],
        r.best?.downloads > 0 && [h('dt', {}, 'Downloads'), h('dd', {}, r.best.downloads.toLocaleString('en'))]),
      h('p', { class: 'all-releases' }, external(`${repo}/releases`, 'All releases on GitHub'))),
    h('div', { class: 'app-rest' }, ...[ // topics come after the download box on phones
    meta.topics?.length > 0 && h('ul', { class: 'topics', 'aria-label': 'Topics', translate: 'no' }, meta.topics.map(t =>
      h('li', {}, h('a', { href: `#/?${new URLSearchParams({ q: `topic:${t}` })}` }, t)))),
    shots,
    r.release?.notes?.length > 0 && h('section', { class: 'news', 'aria-labelledby': 'news-title' },
      h('h2', { id: 'news-title' }, `What’s new in ${r.release.tag}`), h('div', { class: 'notes' }, notes(r.release.notes)),
      h('p', {}, external(r.release.url, 'Full release notes'))),
    r.others.length > 0 && h('section', { class: 'files' }, h('h2', {}, `Other files for your ${noun()}`), r.others.map(fileLink)),
    r.files.length > 0 && h('details', { class: 'all-files' },
      h('summary', {}, `All files in ${r.release?.tag || 'this release'} (${r.files.length})`),
      GROUPS.map(([os, label]) => { const fs = r.files.filter(f => (f.os in OS_NAMES ? f.os : null) === os); return fs.length > 0 && [h('h3', {}, label), fs.map(fileLink)]; })),
    badge(meta.full)].filter(Boolean))));
  main.querySelector('h1').focus({ preventScroll: true }); // drawn after route() ran, so focus it here

  // Screenshots from the README, as GitHub shows them (outside pictures come through GitHub's image proxy).
  // Kept 4 minutes: GitHub's links to pictures uploaded in issues and READMEs stop working after about 5.
  gh(`repos/${meta.full}/readme`, 4 * 60e3, 'application/vnd.github.html+json').then(list => {
    if (mine !== renders || !list.length) return;
    shots.append(h('h2', { id: 'shots-title' }, 'Screenshots'), h('ul', { class: 'shot-strip' }, list.map((s, i) => h('li', {},
      h('a', { href: s.src, target: '_blank', rel: 'noopener' }, h('img', { src: s.src, loading: 'lazy', decoding: 'async',
        alt: s.alt && !/^(image|img|screenshot|screen ?shot|preview|demo|\d+)$/i.test(s.alt.trim()) ? s.alt : `Screenshot ${i + 1} of ${name}`,
        onerror: e => e.target.closest('li').remove() }))))));
    shots.hidden = false;
  }).catch(() => {}); // no README, or GitHub's limit is used up: no screenshots
}

// ---- routing: #/ (home), #/?shelf=…, #/?q=…, #/owner/repo (a project) ----
function route() {
  renders++;
  const m = location.hash.match(/^#\/([\w.-]+)\/([\w.-]+)\/?$/), params = new URLSearchParams(location.hash.split('?')[1] || '');
  searchBox.value = params.get('q') || '';
  if (m && `${m[1]}/${m[2]}`.toLowerCase() === SELF) return location.replace('#/app'); // keeps old links working without the username
  if (location.hash === '#/app') project(SELF);
  else if (m) project(`${m[1]}/${m[2]}`);
  else if (params.get('q')?.trim()) results(params.get('q').trim());
  else home(params);
  main.querySelector('h1')?.focus({ preventScroll: true });
  scrollTo(0, 0);
}
addEventListener('hashchange', route);

for (const el of document.querySelectorAll('[data-icon]')) el.prepend(icon(el.dataset.icon));
document.querySelector('.skip').onclick = e => { e.preventDefault(); (main.querySelector('h1') || main).focus(); }; // a #main link would be read as a route
auto = await detectDevice(navigator, /Macintosh/.test(navigator.userAgent) ? gpuName() : '');
device = picked() || auto;
showDevice();
route();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
