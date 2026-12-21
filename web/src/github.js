// GitHub's public API, called straight from this device: there is no RightFile server in between.
// Answers are kept for 10 minutes, and reused when GitHub can't be reached or its free limit is used up.
// No manual ETag: GitHub only waives the limit for 304s on signed-in requests, and the browser's own cache already revalidates.
import { storeLinks } from './match.js';

const API = 'https://api.github.com/';
const rate = { left: null, reset: 0 };
const trimRepo = r => ({ full: r.full_name, description: r.description, homepage: r.homepage, stars: r.stargazers_count,
  language: r.language, avatar: r.owner?.avatar_url, url: r.html_url, archived: r.archived, pushed: r.pushed_at, license: r.license?.spdx_id });
const TRIM = [ // keep only what the app shows, so the cache stays small
  [/^search\/repositories\?/, d => ({ total: d.total_count, items: d.items.map(trimRepo) })],
  [/^repos\/[\w.-]+\/[\w.-]+\/releases\?/, d => d.map(r => ({ tag: r.tag_name, name: r.name, draft: r.draft, prerelease: r.prerelease,
    published: r.published_at, url: r.html_url, links: storeLinks(r.body),
    assets: r.assets.map(a => ({ name: a.name, size: a.size, url: a.browser_download_url })) }))],
  [/^repos\/[\w.-]+\/[\w.-]+$/, trimRepo],
];

export async function gh(path, fresh = 10 * 60e3) {
  const key = 'gh:' + path;
  let hit = null;
  try { hit = JSON.parse(localStorage.getItem(key)); } catch { /* nothing kept */ }
  if (hit && Date.now() - hit.at < fresh) return hit.data;
  let r;
  try { r = await fetch(API + path, { headers: { Accept: 'application/vnd.github+json' } }); }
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
  const data = (TRIM.find(([re]) => re.test(path))?.[1] || (x => x))(await r.json());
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
