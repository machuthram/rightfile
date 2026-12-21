// RightFile's core: pick the right download from a GitHub release for one device, by rules (no AI, no network).
// Pure functions, tested in Node against real release lists in test/fixtures.

export const OS_NAMES = { windows: 'Windows', macos: 'Mac', linux: 'Linux', android: 'Android', ios: 'iPhone and iPad' };
const NOUN = { windows: 'PC', macos: 'Mac', linux: 'Linux computer', android: 'Android phone', ios: 'iPhone or iPad' };
export const deviceNoun = os => NOUN[os];
export const CHIPS = { // what a person can pick in the device menu
  windows: { x64: 'Intel or AMD (64-bit)', arm64: 'ARM (Snapdragon)', x86: 'Intel or AMD (32-bit)' },
  macos: { arm64: 'Apple chip (M1 or newer)', x64: 'Intel chip' },
  linux: { x64: 'Intel or AMD (64-bit)', arm64: 'ARM 64-bit', arm: 'ARM 32-bit', x86: 'Intel or AMD (32-bit)' },
  android: { arm64: 'ARM 64-bit (most phones)', arm: 'ARM 32-bit (older phones)', x64: 'Intel or AMD 64-bit', x86: 'Intel or AMD 32-bit' },
  ios: { arm64: 'Apple chip' },
};
const CHIP = { x64: 'Intel/AMD 64-bit', arm64: 'ARM 64-bit', arm: 'ARM 32-bit', x86: '32-bit Intel/AMD' };
export const chipName = (os, arch) => os === 'macos' ? (arch === 'arm64' ? 'Apple chip' : 'Intel chip') : CHIP[arch] || arch;
export const deviceName = d => d.os === 'ios' ? OS_NAMES.ios : `${OS_NAMES[d.os]}, ${chipName(d.os, d.arch)}`;

const set = s => new Set(s.split(' '));
const OS_WORDS = [ // first match wins: "aarch64-linux-android" is Android, "x86_64-pc-windows-gnu" is Windows
  ['android', set('android')],
  ['ios', set('ios iphone ipad ipados iphoneos')],
  ['windows', set('windows win win32 win64 msvc mingw mingw32 mingw64 winnt')],
  ['macos', set('macos mac darwin osx macosx apple')],
  ['linux', set('linux gnu musl gnueabi gnueabihf musleabi musleabihf anylinux manylinux ubuntu debian debian11 debian12 debian13 fedora centos rhel suse opensuse el7 el8 el9 el10')],
  ['other', set('freebsd netbsd openbsd dragonfly illumos solaris sunos aix haiku wasm wasm32 wasi emscripten web browser chrome firefox edge opera safari extension selfhosted')],
];
const ARCH_WORDS = [
  ['x64', set('x64 amd64 x8664 win64 intel 64bit')],
  ['arm64', set('arm64 aarch64 armv8 armv8a arm64e arm64v8 silicon')],
  ['arm', set('arm armv7 armv7l armv7a armv7hl armv8l armeabi armhf arm32 arm32v7 armv6 armv6l armv6hf gnueabihf musleabihf')],
  ['x86', set('x86 i386 i486 i586 i686 386 ia32 x32 32bit')],
  ['any', set('universal universal2 fat noarch all any multiarch')],
  ['other', set('riscv riscv32 riscv64 riscv64gc s390x ppc ppc64 ppc64le ppc64el powerpc powerpc64 powerpc64le mips mipsel mipsle mips64 mips64el mips64le loong64 loongarch64 sparc sparc64 armel armv5 armv5te')],
];
const KINDS = [ // [file ending, kind, the system it implies]
  [/\.apk$/, 'apk', 'android'], [/\.ipa$/, 'ipa', 'ios'],
  [/\.(msix|msixbundle|appx|appxbundle)$/, 'msix', 'windows'], [/\.msi$/, 'msi', 'windows'], [/\.exe$/, 'exe', 'windows'],
  [/\.dmg$/, 'dmg', 'macos'], [/\.pkg$/, 'pkg', 'macos'],
  [/\.appimage$/, 'appimage', 'linux'], [/\.deb$/, 'deb', 'linux'], [/\.rpm$/, 'rpm', 'linux'],
  [/\.flatpak$/, 'flatpak', 'linux'], [/\.snap$/, 'snap', 'linux'], [/\.pkg\.tar\.(zst|xz|gz)$/, 'pacman', 'linux'],
  [/\.(zip|7z|tar|tgz|tbz2?|txz|tar\.(gz|xz|bz2|zst))$/, 'archive', null],
  [/\.(gz|xz|bz2|zst)$/, 'packed', null], // one compressed program
];
// checksums, signatures, updater metadata, install scripts, debug symbols: never shown
const SKIP_EXT = /\.(sha\d*|md5|sig|asc|minisig|digest|pem|crt|cer|sbom|spdx|blockmap|zsync|ya?ml|json|xml|txt|md|html?|sh|ps1|bat|cmd|nupkg|asar(\.gz)?|aab|pdb|dsym(\.zip)?|debug|archive)$/i;
const SKIP_TOKEN = /^(sha\d*(sums?)?|md5(sums?)?|checksums?|sums|hashes|digests?|sbom|src|source|sources|symbols?|dbg|dbgsym|debuginfo|pdb|dsym)$/;
const ALIAS = [[/-x86-64(?=-)/g, '-x64'], [/-arm-64(?=-)/g, '-arm64'], [/-arm64-v8a(?=-)/g, '-arm64'], [/-armeabi-v7a(?=-)/g, '-armv7'],
  [/-arm-v7(?=-)/g, '-armv7'], [/-64-bit(?=-)/g, '-64bit'], [/-32-bit(?=-)/g, '-32bit']];
// words that say what a file is, not which variant it is
const NEUTRAL = new Set([...OS_WORDS, ...ARCH_WORDS].flatMap(([, s]) => [...s]).concat(
  'setup installer install portable signed release unknown pc app desktop bin binary static gui zip tar gz tgz xz zst 7z exe msi dmg pkg apk deb rpm appimage flatpak snap ipa msix appx'.split(' ')));
const BASE = { // how good each kind of file is for an ordinary person on that system
  windows: { exe: 54, msi: 56, msix: 40, archive: 34, binary: 30, packed: 20 },
  macos: { dmg: 60, pkg: 54, archive: 40, binary: 32, packed: 20 },
  linux: { appimage: 64, deb: 55, rpm: 50, flatpak: 46, archive: 42, pacman: 38, snap: 36, binary: 36, packed: 24 },
  android: { apk: 60 },
};

function tokens(stem) {
  let s = stem.replace(/(ios|ipados|macos|watchos|tvos)/gi, m => m.toLowerCase())
    .replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  s = `-${s}-`;
  for (const [re, to] of ALIAS) s = s.replace(re, to);
  s = s.replace(/-v?\d+(?:-\d+[a-z]?)+(?=-)/g, ''); // version numbers: 1.19.1, v0.21.3, 2026.11.2
  return s.split('-').filter(Boolean);
}
const lookup = (list, t) => list.find(([, s]) => t.some(x => s.has(x)))?.[0] ?? null;

// What one release file is: { kind, os, arch } (os/arch null when the name doesn't say), or { skip } for noise.
export function classify(name) {
  const lower = name.toLowerCase();
  if (SKIP_EXT.test(lower)) return { name, skip: true };
  let kind = 'binary', os = null, stem = name;
  const k = KINDS.find(([re]) => re.test(lower));
  if (k) { [, kind, os] = k; stem = name.slice(0, lower.search(k[0])); }
  else if (/\.[a-z][a-z0-9]{1,8}$/i.test(name)) kind = 'other'; // .iso, .img…: listed, never picked
  const t = tokens(stem);
  if (t.some(x => SKIP_TOKEN.test(x))) return { name, skip: true };
  const said = lookup(OS_WORDS, t);
  if (!os || (kind === 'pkg' && said === 'other')) os = said;
  let arch = lookup(ARCH_WORDS, t);
  if ((os === 'windows' || os === 'macos') && arch === 'arm') arch = 'arm64'; // "win-arm" builds are for 64-bit ARM
  const installer = kind === 'exe' && /setup|install/i.test(stem) && !/no-?install|portable|uninstall/i.test(stem);
  return { name, kind, os, arch, installer, portable: /portable|no-?install/i.test(stem), tokens: t };
}

// Can a file built for `arch` run on this device? → { fit: 'yes' | 'maybe' | null, bonus, note }
function fitOf({ os, arch }, dev) {
  const d = dev.arch;
  if (os === 'ios' || arch === 'other') return { fit: null };
  if (arch === d) return { fit: 'yes', bonus: 15, note: 'exact' };
  if (arch === 'any') return { fit: 'yes', bonus: 12, note: 'any' };
  if (!arch) {
    if (os === 'android') return { fit: 'yes', bonus: 10, note: 'apk-any' }; // one APK without an ABI is usually for every phone
    if (os === 'macos') return { fit: 'yes', bonus: 8, note: 'mac-unsaid' }; // universal, or runs through Rosetta
    if (d === 'x64') return { fit: 'yes', bonus: 8, note: 'unsaid' };        // desktop builds without a chip are nearly always x64
    if (os === 'windows' && d === 'arm64') return { fit: 'maybe', bonus: 8, note: 'win-emulation-unsaid' };
    return { fit: 'maybe', bonus: 6, note: 'unsaid-other' };
  }
  return {
    'windows:x64:x86': { fit: 'yes', bonus: 6, note: '32bit' },
    'android:x64:x86': { fit: 'yes', bonus: 6, note: '32bit' },
    'macos:arm64:x64': { fit: 'yes', bonus: 5, note: 'rosetta' },
    'windows:arm64:x64': { fit: 'maybe', bonus: 3, note: 'win-emulation' },
    'windows:arm64:x86': { fit: 'maybe', bonus: 2, note: 'win-emulation' },
    'android:arm64:arm': { fit: 'maybe', bonus: 4, note: 'arm32' },
    'linux:arm64:arm': { fit: 'maybe', bonus: 4, note: 'arm32-linux' },
    'linux:x64:x86': { fit: 'maybe', bonus: 4, note: '32bit-linux' },
  }[`${os}:${d}:${arch}`] || { fit: null };
}

// The best file in one release for this device, plus the other files that also fit.
export function pickFrom(assets, dev) {
  const all = assets.map(a => ({ a, c: classify(a.name) })).filter(x => !x.c.skip);
  const cands = all.filter(x => x.c.os === dev.os && x.c.kind !== 'other').map(x => ({ ...x, ...fitOf(x.c, dev) })).filter(x => x.fit);
  if (!cands.length) return { all, best: null, others: [] };
  // words every candidate shares (the app's name) don't count; leftover words mark variants: cli, server, rocm, stealth…
  const common = new Set(cands[0].c.tokens.filter(t => cands.every(x => x.c.tokens.includes(t))));
  for (const x of cands) {
    x.extra = x.c.tokens.filter(t => !common.has(t) && !NEUTRAL.has(t) && !/^v?\d+[a-z]?$/.test(t)).length;
    x.score = (BASE[dev.os]?.[x.c.kind] ?? 0) + (x.c.installer ? 6 : 0) - (x.c.portable ? 2 : 0) + x.bonus - 20 * x.extra
      + (dev.os === 'macos' && /\.zip$/i.test(x.a.name) ? 6 : 0) + (x.c.tokens.includes('msvc') ? 1 : 0)
      + (dev.os === 'linux' && x.c.tokens.some(t => t.startsWith('gnu')) ? 1 : 0) + (x.c.tokens.some(t => /eabihf$/.test(t)) ? 1 : 0); // usual Linux: glibc, hard-float
  }
  cands.sort((p, q) => (q.fit === 'yes') - (p.fit === 'yes') || q.score - p.score || p.extra - q.extra || p.a.name.length - q.a.name.length);
  return { all, best: cands[0], others: cands.slice(1) };
}

// The newest finished release with something for this device; test versions only when no finished release has any.
export function pickRelease(releases, dev) {
  const live = releases.filter(r => !r.draft);
  for (const pool of [live.filter(r => !r.prerelease), live.filter(r => r.prerelease)])
    for (const r of pool) { const p = pickFrom(r.assets, dev); if (p.best) return { release: r, ...p }; }
  return null;
}

// A file name split into the parts the rules read, each with a short label: shown under a download so people see why it fits.
// → [{ text, role, label?, os?, arch?, kind? }]; role: name | version | os | arch | setup | portable | kind | word | sep
const SHORT_OS = { windows: 'Windows', macos: 'Mac', linux: 'Linux', android: 'Android', ios: 'iPhone', other: 'other system' };
const SHORT_KIND = { exe: 'program', msi: 'installer', msix: 'app package', dmg: 'disk image', pkg: 'installer', appimage: 'Linux app',
  deb: 'Debian package', rpm: 'RPM package', flatpak: 'Flatpak', snap: 'Snap', pacman: 'Arch package', apk: 'Android app', ipa: 'iPhone app',
  archive: 'compressed', packed: 'compressed', other: 'file type' };
const CHIP_ALIAS = { x8664: 'x64', arm64v8a: 'arm64', armeabiv7a: 'arm', armv7: 'arm', '64bit': 'x64', '32bit': 'x86' };
const chipLabel = (os, arch) => arch === 'any' ? 'any chip' : arch === 'other' ? 'other chip' : chipName(os, arch);
const PIECE = /x86[-_]64|arm[-_]64|arm64[-_]v8a?|armeabi[-_]v7a|arm[-_]v7|(?:64|32)[-_]bit|(?<![a-z0-9])v?\d+(?:[._-]\d+[a-z]?)+(?![a-z0-9])|[a-z0-9]+|[^a-z0-9]+/gi;
function part(text, fileOs) {
  const t = text.toLowerCase().replace(/[-_]/g, '');
  if (!/[a-z0-9]/i.test(text)) return { text, role: 'sep' };
  if (/^v?\d+(?:[._-]\d+[a-z]?)+$/i.test(text)) return { text, role: 'version', label: 'version' };
  const os = lookup(OS_WORDS, [t]), arch = CHIP_ALIAS[t] || lookup(ARCH_WORDS, [t]);
  if (os && arch) return { text, role: 'os', os, arch, label: `${SHORT_OS[os]} ${{ x64: '64-bit', x86: '32-bit' }[arch] || chipLabel(os, arch)}` }; // win64
  if (os) return { text, role: 'os', os, label: SHORT_OS[os] };
  if (arch) return { text, role: 'arch', arch, label: chipLabel(fileOs, arch) };
  if (/^(setup|installer|install)$/.test(t)) return { text, role: 'setup', label: 'installer' };
  if (/^(portable|noinstall)$/.test(t)) return { text, role: 'portable', label: 'no install' };
  return { text, role: 'word' };
}
export function decode(name) {
  const lower = name.toLowerCase(), k = KINDS.find(([re]) => re.test(lower));
  const at = k ? lower.search(k[0]) : /\.[a-z][a-z0-9]{1,8}$/i.exec(name)?.index ?? name.length;
  const fileOs = classify(name).os, known = w => lookup(OS_WORDS, [w]) || lookup(ARCH_WORDS, [w]);
  let out = (name.slice(0, at).match(PIECE) || []) // "VSCodiumSetup" → VSCodium + Setup, but "macOS" stays whole
    .flatMap(p => /^[a-z0-9]+$/i.test(p) && !known(p.toLowerCase()) ? p.split(/(?<=[a-z])(?=[A-Z])/) : [p]).map(p => part(p, fileOs));
  let lead = out.findIndex(s => s.role !== 'word' && s.role !== 'sep'); // the leading words are the app's name: draw.io, termux-app
  if (lead < 0) lead = out.length;
  while (lead > 0 && out[lead - 1].role === 'sep') lead--;
  if (lead) out = [{ text: out.slice(0, lead).map(s => s.text).join(''), role: 'name', label: 'name' }, ...out.slice(lead)];
  for (let i = out.length - 1; i >= 2; i--) // halves that say the same are one part: "apple-darwin" is Mac
    if (out[i - 1].role === 'sep' && out[i].label && out[i].label === out[i - 2].label)
      out.splice(i - 2, 3, { ...out[i - 2], text: out[i - 2].text + out[i - 1].text + out[i].text });
  if (at < name.length) out.push({ text: name.slice(at), role: 'kind', kind: k?.[1] || 'other', os: k?.[2] || null, label: SHORT_KIND[k?.[1] || 'other'] });
  return out;
}

const STORES = [
  ['appstore', 'ios', /^https:\/\/apps\.apple\.com\/\S+/, 'Get it on the App Store', 'It’s on the App Store.'],
  ['testflight', 'ios', /^https:\/\/testflight\.apple\.com\/join\/\w+/, 'Join the TestFlight beta', 'It has a TestFlight beta for iPhone.'],
  ['play', 'android', /^https:\/\/play\.google\.com\/store\/apps\/details\?id=[\w.]+/, 'Get it on Google Play', 'It’s on Google Play.'],
  ['fdroid', 'android', /^https:\/\/f-droid\.org\/(?:[a-z]{2}(?:[-_][A-Za-z]+)?\/)?packages\/[\w.]+/, 'Get it on F-Droid', 'It’s on F-Droid.'],
];
// store links in a release's notes (kept by the GitHub client so a release body needn't be stored)
export const storeLinks = text => (String(text || '').match(/https:\/\/[^\s)<>"'\]]+/g) || []).filter(u => STORES.some(([, , re]) => re.test(u)));
const storeFor = (os, urls) => {
  for (const [kind, sys, re, label, says] of STORES) { const url = urls.find(u => sys === os && re.test(u)); if (url) return { kind, url, label, says }; }
  return null;
};

function why(note, dev) {
  const n = NOUN[dev.os];
  return {
    exact: `Made for your ${n} (${chipName(dev.os, dev.arch)}).`,
    any: `One file that works on every ${n}, whatever the chip.`,
    'apk-any': 'One file for all Android phones.',
    'mac-unsaid': 'The file name doesn’t say which chip. Mac downloads like this normally work on Apple and Intel chips.',
    unsaid: `The file name doesn’t say which chip, so it’s most likely the usual Intel/AMD 64-bit build, which suits your ${n}.`,
    'win-emulation': 'It’s made for Intel/AMD PCs. Windows on ARM can usually run it through emulation, a little slower.',
    'win-emulation-unsaid': 'The file name doesn’t say which chip. If it’s the usual Intel/AMD build, Windows on ARM can usually run it through emulation.',
    'unsaid-other': `The file name doesn’t say which chip, so it may not be built for your ${n}.`,
    '32bit': 'It’s the 32-bit version, which runs fine on your 64-bit system.',
    rosetta: 'It’s made for Intel Macs. Your Mac runs it through Rosetta, which macOS offers to install the first time.',
    arm32: 'It’s the 32-bit version. Most phones run it, but some newer phones only run 64-bit apps.',
    'arm32-linux': 'It’s the 32-bit ARM version, so your system needs 32-bit support.',
    '32bit-linux': 'It’s the 32-bit version, so your Linux needs 32-bit libraries.',
  }[note];
}
const list = xs => xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`;

// Everything the app shows for one project: a verdict in plain words, the file to download and the rest.
export function check(releases, dev, { homepage = '' } = {}) {
  const pick = pickRelease(releases, dev);
  const newest = releases.find(r => !r.draft && !r.prerelease) || releases.find(r => !r.draft) || null;
  const store = storeFor(dev.os, [homepage || '', ...releases.slice(0, 5).flatMap(r => r.links || [])]);
  const out = { fit: 'no', best: null, others: [], release: pick?.release || newest, reasons: [], store, files: [] };
  out.files = (pick?.all || (newest ? pickFrom(newest.assets, dev).all : [])).map(({ a, c }) => ({ ...a, os: c.os, arch: c.arch, kind: c.kind }));
  if (pick) {
    const file = x => ({ ...x.a, kind: x.c.kind, arch: x.c.arch, fit: x.fit, why: why(x.note, dev) });
    out.best = file(pick.best); out.others = pick.others.map(file); out.fit = pick.best.fit;
    out.reasons.push(out.best.why);
    if (pick.release.prerelease) out.reasons.push('It’s a test version (pre-release): there’s no finished release for your device yet.');
    else if (newest && pick.release !== newest) out.reasons.push(`The newest release (${newest.tag}) has nothing for your ${NOUN[dev.os]}, so this is from ${pick.release.tag}.`);
  }
  if (store && out.fit !== 'yes') { out.fit = 'yes'; out.reasons.unshift(store.says); }
  if (out.fit !== 'no') return out;
  // nothing fits: say why, in words a person can act on
  const scanned = releases.filter(r => !r.draft).slice(0, 5).flatMap(r => r.assets.map(a => classify(a.name)));
  const oses = Object.keys(OS_NAMES).filter(o => scanned.some(c => !c.skip && c.os === o && c.kind !== 'other'));
  const chips = [...new Set(scanned.filter(c => !c.skip && c.os === dev.os && c.arch && c.kind !== 'other').map(c => c.arch))];
  if (!releases.length) out.reasons.push('This project hasn’t published any releases.');
  else if (dev.os === 'ios') out.reasons.push(scanned.some(c => c.kind === 'ipa')
    ? 'There’s an iPhone file (.ipa), but iPhones only install apps from the App Store. Tools such as AltStore can sideload it.'
    : 'iPhones and iPads only install apps from the App Store, and this project doesn’t link to one.');
  else if (oses.includes(dev.os)) out.reasons.push(`It’s only built for ${list(chips.filter(c => c !== 'any' && CHIP[c]).map(c => chipName(dev.os, c))) || 'other chips'}, not for your ${chipName(dev.os, dev.arch)}.`);
  else if (oses.length) out.reasons.push(`There’s no ${OS_NAMES[dev.os]} version. It’s available for ${list(oses.map(o => OS_NAMES[o]))}.`);
  else out.reasons.push('Its releases have no ready-made apps, so it has to be built from the source code.');
  return out;
}
