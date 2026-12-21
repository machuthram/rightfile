// The app catalog: the apps on each shelf and which devices each one has a file for. It's built once a day on
// GitHub's machines (scripts/catalog.mjs) and published next to the site as catalog.json, so browsing costs no GitHub requests.
import { check, CHIPS } from './match.js';

// Each shelf is a GitHub search for a topic; stars:>300 keeps it to projects people use.
export const SHELVES = [
  ['Notes', 'topic:note-taking'], ['Music', 'topic:music-player'], ['Video', 'topic:video-player'], ['Photos', 'topic:image-editor'],
  ['Passwords', 'topic:password-manager'], ['File sharing', 'topic:file-sharing'], ['Privacy', 'topic:privacy'],
  ['Downloaders', 'topic:downloader'], ['Emulators', 'topic:emulator'], ['Developer tools', 'topic:developer-tools'],
  ['Command line', 'topic:cli'], ['Android', 'topic:android-app'], ['Desktop', 'topic:desktop-app'],
];
export const shelfQuery = q => `${q} stars:>300 archived:false -topic:awesome-list -topic:awesome`;

// One letter per device, in this order: y = fits, m = might work, n = nothing
export const DEVICES = Object.entries(CHIPS).flatMap(([os, chips]) => Object.keys(chips).map(arch => `${os}/${arch}`));
const CODE = { yes: 'y', maybe: 'm', no: 'n' }, WORD = { y: 'yes', m: 'maybe', n: 'no' };
export const fitsOf = (releases, homepage) =>
  DEVICES.map(d => { const [os, arch] = d.split('/'); return CODE[check(releases, { os, arch }, { homepage }).fit]; }).join('');
export const fitOn = (app, dev) => WORD[app?.fits?.[DEVICES.indexOf(`${dev.os}/${dev.arch}`)]] || null;
export const systemsOf = app => [...new Set(DEVICES.filter((d, i) => app?.fits?.[i] === 'y').map(d => d.split('/')[0]))];

export const SITE = 'https://machuthram.github.io/rightfile/'; // the desktop and Android apps read the published catalog
let loading;
export const loadCatalog = () => loading ??= fetch('catalog.json').then(r => r.ok ? r.json() : Promise.reject(new Error(r.status)))
  .catch(() => fetch(`${SITE}catalog.json`).then(r => r.ok ? r.json() : null)).catch(() => null);
