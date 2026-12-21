// Builds the site's catalog.json: the apps on every shelf and which devices each one has a file for, using the same
// rules as the app. Runs on GitHub's machines with the workflow's own token (about 400 requests).
// usage: GITHUB_TOKEN=… node scripts/catalog.mjs public/catalog.json
import { writeFileSync } from 'node:fs';
import { SHELVES, shelfQuery, DEVICES, fitsOf } from '../src/lib/catalog.js';
import { trimRepo, trimReleases, shotsFrom } from '../src/lib/github.js';
import { pickRelease } from '../src/lib/match.js';
import { findIcon } from './icon.mjs';

const [out] = process.argv.slice(2);
if (!out) throw new Error('usage: node scripts/catalog.mjs <output file>');
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function api(path, accept = 'application/vnd.github+json') {
  for (let attempt = 1; ; attempt++) {
    const r = await fetch(`https://api.github.com/${path}`, { headers: { Accept: accept, 'User-Agent': 'rightfile-catalog',
      ...(process.env.GITHUB_TOKEN && { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` }) } });
    if (r.ok) return accept.includes('html') ? r.text() : r.json();
    if (r.status === 404) return null;
    if ([403, 429, 500, 502, 503].includes(r.status) && attempt < 4) { await sleep((+r.headers.get('retry-after') || 20 * attempt) * 1000); continue; }
    throw new Error(`GitHub answered ${r.status} for ${path}`);
  }
}

// Shelves keep projects under a license GitHub recognizes (an open-source one); search still covers everything.
const licensed = r => r.license?.spdx_id && r.license.spdx_id !== 'NOASSERTION';
const shelves = [], repos = new Map();
for (const [name, q] of SHELVES) {
  const found = await api(`search/repositories?${new URLSearchParams({ q: shelfQuery(q), sort: 'stars', order: 'desc', per_page: 30 })}`);
  const items = found.items.filter(licensed);
  shelves.push([name, items.map(r => r.full_name)]);
  for (const r of items) repos.set(r.full_name, r);
  await sleep(2500); // searches: 30 a minute
}

const apps = {}, releasesOf = new Map();
const list = [...repos.values()];
for (let i = 0; i < list.length; i += 6) await Promise.all(list.slice(i, i + 6).map(async r => {
  const rels = trimReleases(await api(`repos/${r.full_name}/releases?per_page=10`) || []);
  const fits = fitsOf(rels, r.homepage);
  if (!/[ym]/.test(fits)) return; // nothing to install: a library, or source code only
  const newest = rels.find(x => !x.draft && !x.prerelease) || rels.find(x => !x.draft);
  const { archived, ...repo } = trimRepo(r); // shelves never hold archived projects
  apps[r.full_name] = { ...repo, topics: repo.topics.slice(0, 4), pushed: r.pushed_at?.slice(0, 10),
    fits, tag: newest?.tag, released: newest?.published?.slice(0, 10), downloads: newest?.assets.reduce((n, a) => n + (a.downloads || 0), 0) || 0 };
  releasesOf.set(r.full_name, rels);
}));

// Each app's own icon (see icon.mjs); without one the page draws a letter tile, or shows an organization's logo.
const readmes = new Map();
const readme = async full => readmes.get(full) ?? readmes.set(full, await api(`repos/${full}/readme`, 'application/vnd.github.html+json') || '').get(full);
const names = Object.keys(apps);
for (let i = 0; i < names.length; i += 6) await Promise.all(names.slice(i, i + 6).map(async full => {
  const icon = await findIcon(full, await readme(full));
  if (icon) apps[full].icon = icon;
}));

// Featured on the home page: established apps (a year old, 3,000+ stars, updated in the last six months) with a screenshot,
// and the file each device gets, for the decoder.
const days = d => (Date.now() - new Date(d)) / 864e5;
const established = full => { const r = repos.get(full); return days(r.created_at) > 365 && r.stargazers_count >= 3000 && days(r.pushed_at) < 180; };
const featured = [];
for (const [, names] of shelves) for (const full of names.filter(n => apps[n] && established(n)).slice(0, 3)) {
  if (featured.some(f => f.full === full)) continue;
  const html = await readme(full);
  const shot = shotsFrom(html || '', full).find(s => !/[?&]jwt=/.test(s.src)); // signed links expire within minutes
  if (!shot) continue;
  const rels = releasesOf.get(full);
  featured.push({ full, shot: shot.src, files: DEVICES.map(d => { const [os, arch] = d.split('/'); return pickRelease(rels, { os, arch })?.best.a.name || ''; }) });
}

const kept = shelves.map(([name, names]) => [name, names.filter(n => apps[n])]);
writeFileSync(out, JSON.stringify({ at: new Date().toISOString(), devices: DEVICES, shelves: kept, apps, featured }));
console.log(`${Object.keys(apps).length} apps (${names.filter(n => apps[n].icon).length} with icons) on ${kept.length} shelves, ${featured.length} featured → ${out}`);
