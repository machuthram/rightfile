import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { classify, check, storeLinks, decode } from '../src/lib/match.js';
import { readdirSync } from 'node:fs';

const D = {
  W64: { os: 'windows', arch: 'x64' }, WARM: { os: 'windows', arch: 'arm64' }, W86: { os: 'windows', arch: 'x86' },
  MARM: { os: 'macos', arch: 'arm64' }, MX64: { os: 'macos', arch: 'x64' },
  L64: { os: 'linux', arch: 'x64' }, LARM: { os: 'linux', arch: 'arm64' }, LV7: { os: 'linux', arch: 'arm' },
  AARM: { os: 'android', arch: 'arm64' }, AV7: { os: 'android', arch: 'arm' }, IOS: { os: 'ios', arch: 'arm64' },
};
const load = f => JSON.parse(readFileSync(new URL(`fixtures/${f}.json`, import.meta.url)));

// Real releases (fetched Dec 2026) → the file a person on that device should get. null = nothing fits.
// A regex where two files are equally right.
const EXPECT = {
  localsend_localsend: { W64: 'LocalSend-1.19.1-windows-x86-64.exe', WARM: 'LocalSend-1.19.1-windows-arm-64.zip', MARM: 'LocalSend-1.19.1.dmg',
    L64: 'LocalSend-1.19.1-linux-x86-64.AppImage', LARM: 'LocalSend-1.19.1-linux-arm-64.deb', AARM: 'LocalSend-1.19.1-android-arm64v8.apk',
    AV7: 'LocalSend-1.19.1-android-arm32v7.apk', IOS: null },
  VSCodium_vscodium: { W64: 'VSCodiumSetup-x64-1.143.17232.exe', WARM: 'VSCodiumSetup-arm64-1.143.17232.exe', MARM: 'VSCodium.arm64.1.143.17232.dmg',
    MX64: 'VSCodium.x64.1.143.17232.dmg', L64: 'VSCodium-1.143.17232-anylinux-x86_64.AppImage', LARM: 'VSCodium-1.143.17232-anylinux-aarch64.AppImage', AARM: null },
  syncthing_syncthing: { W64: 'syncthing-windows-amd64-v2.2.0.zip', WARM: 'syncthing-windows-arm64-v2.2.0.zip', MARM: 'syncthing-macos-arm64-v2.2.0.zip',
    L64: 'syncthing_2.2.0_amd64.deb', LARM: 'syncthing_2.2.0_arm64.deb', LV7: 'syncthing_2.2.0_armhf.deb', AARM: null },
  rustdesk_rustdesk: { W64: 'rustdesk-1.5.5-x86_64.msi', WARM: 'rustdesk-1.5.5-aarch64.msi', MARM: 'rustdesk-1.5.5-aarch64.dmg', MX64: 'rustdesk-1.5.5-x86_64.dmg',
    L64: 'rustdesk-1.5.5-x86_64.AppImage', LARM: 'rustdesk-1.5.5-aarch64.AppImage', AARM: 'rustdesk-1.5.5-aarch64-signed.apk', AV7: 'rustdesk-1.5.5-armv7-signed.apk' },
  keepassxreboot_keepassxc: { W64: 'KeePassXC-2.8.0-x64.msi', WARM: 'KeePassXC-2.8.0-ARM64.msi', MARM: /^KeePassXC-2\.8\.0(-1)?-arm64\.dmg$/,
    L64: /^KeePassXC-2\.8\.0(-1)?-x86_64\.AppImage$/, LARM: /^KeePassXC-2\.8\.0(-1)?-aarch64\.AppImage$/ },
  'obsidianmd_obsidian-releases': { W64: 'Obsidian-1.15.1.exe', WARM: 'Obsidian-1.15.1.exe', MARM: 'Obsidian-1.15.1.dmg', L64: 'Obsidian-1.15.1.AppImage',
    LARM: 'Obsidian-1.15.1-arm64.AppImage', AARM: 'Obsidian-1.15.1.apk', AV7: 'Obsidian-1.15.1.apk' },
  'termux_termux-app': { AARM: 'termux-app_v0.118.3+github-debug_arm64-v8a.apk', AV7: 'termux-app_v0.118.3+github-debug_armeabi-v7a.apk', W64: null },
  TeamNewPipe_NewPipe: { AARM: 'NewPipe_v0.29.3.apk', MARM: null },
  mihonapp_mihon: { AARM: 'mihon-arm64-v8a-v0.21.3.apk', AV7: 'mihon-armeabi-v7a-v0.21.3.apk' },
  BurntSushi_ripgrep: { W64: 'ripgrep-16.0.0-x86_64-pc-windows-msvc.zip', WARM: 'ripgrep-16.0.0-aarch64-pc-windows-msvc.zip',
    MARM: 'ripgrep-16.0.0-aarch64-apple-darwin.tar.gz', L64: 'ripgrep_16.0.0-1_amd64.deb', LARM: 'ripgrep-16.0.0-aarch64-unknown-linux-gnu.tar.gz',
    LV7: 'ripgrep-16.0.0-armv7-unknown-linux-gnueabihf.tar.gz', AARM: null },
  'jgraph_drawio-desktop': { W64: 'draw.io-33.0.6-windows-installer.exe', WARM: 'draw.io-arm64-33.0.6-windows-arm64-installer.exe',
    MARM: 'draw.io-arm64-33.0.6.dmg', MX64: 'draw.io-x64-33.0.6.dmg', L64: 'drawio-x86_64-33.0.6.AppImage', LARM: 'drawio-arm64-33.0.6.AppImage' },
  bitwarden_clients: { W64: /^(bit|oss)-Bitwarden-Installer-2026\.11\.2\.exe$/, MARM: /^(bit|oss)-Bitwarden-2026\.11\.2-universal\.dmg$/,
    L64: /^(bit|oss)-Bitwarden-2026\.11\.2-x86_64\.AppImage$/, AARM: null },
  h4ckf0r0day_obscura: { W64: 'obscura-x86_64-windows.zip', WARM: 'obscura-x86_64-windows.zip', MARM: 'obscura-aarch64-macos.tar.gz',
    L64: 'obscura-x86_64-linux.tar.gz', LARM: 'obscura-aarch64-linux.tar.gz', AARM: null },
  ollama_ollama: { W64: 'OllamaSetup.exe', WARM: 'ollama-windows-arm64.zip', MARM: 'Ollama.dmg', L64: 'ollama-linux-amd64.tar.zst', LARM: 'ollama-linux-arm64.tar.zst' },
  neovim_neovim: { W64: 'nvim-win64.msi', WARM: 'nvim-win-arm64.msi', MARM: 'nvim-macos-arm64.tar.gz', L64: 'nvim-linux-x86_64.appimage', LARM: 'nvim-linux-arm64.appimage' },
  'zed-industries_zed': { W64: 'Zed-x86_64.exe', WARM: 'Zed-aarch64.exe', MARM: 'Zed-aarch64.dmg', MX64: 'Zed-x86_64.dmg',
    L64: 'zed-linux-x86_64.tar.gz', LARM: 'zed-linux-aarch64.tar.gz' },
  'AppFlowy-IO_AppFlowy': { W64: 'AppFlowy-0.15.3-windows-x86_64.exe', MARM: 'AppFlowy-0.15.3-macos-arm64.dmg', MX64: 'AppFlowy-0.15.3-macos-x86_64.dmg',
    L64: 'AppFlowy-0.15.3-linux-x86_64.AppImage', LARM: null, AARM: 'AppFlowy-0.15.3-android.apk' },
  telegramdesktop_tdesktop: { W64: 'td-setup-win-x64-7.5.3.exe', WARM: 'td-setup-win-arm-7.5.3.exe', W86: 'td-setup-win-x86-7.5.3.exe',
    MARM: 'td-setup-mac-7.5.3.dmg', L64: 'td-setup-linux-x64-7.5.3.tar.xz' },
  ventoy_Ventoy: { W64: 'ventoy-1.1.19-windows.zip', L64: 'ventoy-1.1.19-linux.tar.gz', MARM: null },
  'OpenHub-Store_GitHub-Store': { W64: 'Komi-Store-1.9.4.msi', MARM: 'Komi-Store-1.9.4-arm64.dmg', MX64: 'Komi-Store-1.9.4-x64.dmg',
    L64: 'Komi-Store-x86_64.AppImage', LARM: null, AARM: 'Komi-Store-1.9.4.apk' },
};

for (const [fixture, cases] of Object.entries(EXPECT)) {
  test(`picks the right file: ${fixture}`, () => {
    const releases = load(fixture);
    for (const [dev, want] of Object.entries(cases)) {
      const r = check(releases, D[dev]);
      const got = r.best?.name ?? null;
      if (want instanceof RegExp) assert.match(String(got), want, `${fixture} on ${dev}`);
      else assert.equal(got, want, `${fixture} on ${dev}`);
      assert.equal(r.fit === 'no', want === null, `${fixture} on ${dev}: verdict ${r.fit}`);
      assert.ok(r.reasons.length && r.reasons.every(Boolean), `${fixture} on ${dev}: says why`);
    }
  });
}

test('verdicts and reasons are honest', () => {
  const obscura = check(load('h4ckf0r0day_obscura'), D.WARM);
  assert.equal(obscura.fit, 'maybe'); // x64-only build on Windows on ARM: emulation
  assert.match(obscura.reasons[0], /emulation/);
  assert.equal(check(load('localsend_localsend'), D.MARM).fit, 'yes');
  assert.match(check(load('AppFlowy-IO_AppFlowy'), D.LARM).reasons[0], /only built for Intel\/AMD 64-bit, not for your ARM 64-bit/);
  assert.match(check(load('syncthing_syncthing'), D.AARM).reasons[0], /no Android version\. It’s available for Windows, Mac and Linux/);
  assert.match(check(load('localsend_localsend'), D.IOS).reasons[0], /App Store/);
  const bw = check(load('bitwarden_clients'), D.W64); // newest release is the web vault: say where the file came from
  assert.equal(bw.release.tag, 'desktop-v2026.11.2');
  assert.match(bw.reasons.join(' '), /newest release \(web-v2026\.11\.5\) has nothing/);
  assert.match(check([], D.W64).reasons[0], /hasn’t published any releases/);
  const rosetta = check([{ tag: 'v1', assets: [{ name: 'app-1.0-x86_64.dmg' }] }], D.MARM);
  assert.equal(rosetta.fit, 'yes'); assert.match(rosetta.reasons[0], /Rosetta/);
  const pre = check([{ tag: 'v2-beta', prerelease: true, assets: [{ name: 'app-2.0.apk' }] }, { tag: 'v1', assets: [{ name: 'app-1.0-win64.zip' }] }], D.AARM);
  assert.equal(pre.release.tag, 'v2-beta'); assert.match(pre.reasons.join(' '), /test version/);
  const draft = check([{ tag: 'v9', draft: true, assets: [{ name: 'app.apk' }] }], D.AARM);
  assert.equal(draft.fit, 'no');
});

test('store links count when there is no file', () => {
  const body = 'Get it on https://apps.apple.com/us/app/example/id123456 or https://f-droid.org/packages/org.example.app/ (not https://example.com/x)';
  const links = storeLinks(body);
  assert.deepEqual(links, ['https://apps.apple.com/us/app/example/id123456', 'https://f-droid.org/packages/org.example.app/']);
  const ios = check([{ tag: 'v1', links, assets: [{ name: 'app-1.0.ipa' }] }], D.IOS);
  assert.equal(ios.fit, 'yes'); assert.equal(ios.store.kind, 'appstore');
  const android = check([{ tag: 'v1', links, assets: [] }], D.AARM);
  assert.equal(android.store.kind, 'fdroid'); assert.equal(android.fit, 'yes');
  assert.match(check([{ tag: 'v1', assets: [{ name: 'app-1.0.ipa' }] }], D.IOS).reasons[0], /AltStore/);
  assert.equal(check([], D.IOS, { homepage: 'https://testflight.apple.com/join/AbC123' }).store.kind, 'testflight');
});

test('classify: names seen in the wild', () => {
  const c = n => { const x = classify(n); return x.skip ? 'skip' : `${x.os}/${x.arch}/${x.kind}`; };
  const cases = {
    'app-1.0.0-x86_64.AppImage': 'linux/x64/appimage', 'app_1.0_all.deb': 'linux/any/deb', 'App-Setup-1.2.exe': 'windows/null/exe',
    'app-1.0-win32-ia32.zip': 'windows/x86/archive', 'app-darwin-universal.zip': 'macos/any/archive', 'jq-linux-amd64': 'linux/x64/binary',
    'yt-dlp_macos': 'macos/null/binary', 'tool-aarch64-linux-android.tar.gz': 'android/arm64/archive', 'tool-x86_64-pc-windows-gnu.zip': 'windows/x64/archive',
    'app-1.0-freebsd-amd64.tar.gz': 'other/x64/archive', 'app-1.0-riscv64.deb': 'linux/other/deb', 'app.iso': 'null/null/other',
    'SHA256SUMS': 'skip', 'app-1.0.dmg.sha256': 'skip', 'latest-mac.yml': 'skip', 'app-1.0-src.tar.gz': 'skip', 'install.sh': 'skip',
    'app-1.0-x64.dmg.blockmap': 'skip', 'app-debug-symbols-x64.zip': 'skip', 'app-1.0.aab': 'skip', 'MyApp-macOS-arm64.zip': 'macos/arm64/archive',
    'MyApp-iOS.ipa': 'ios/null/ipa', 'app-1.0-1.x86_64.rpm': 'linux/x64/rpm', 'app-1.0-x86_64.pkg.tar.zst': 'linux/x64/pacman',
    'td-portable-win-arm-7.5.3.zip': 'windows/arm64/archive', 'app-1.386.0-linux-arm64.tar.gz': 'linux/arm64/archive',
  };
  for (const [name, want] of Object.entries(cases)) assert.equal(c(name), want, name);
  assert.equal(classify('VSCodiumSetup-x64-1.143.exe').installer, true);
  assert.equal(classify('draw.io-arm64-33.0.6-windows-arm64-no-installer.exe').installer, false);
});

test('decode: the parts always rebuild the exact file name', () => {
  for (const f of readdirSync(new URL('fixtures/', import.meta.url)))
    for (const r of load(f.replace(/\.json$/, ''))) for (const { name } of r.assets) assert.equal(decode(name).map(s => s.text).join(''), name);
});

test('decode: labels say what the rules read', () => {
  const d = n => decode(n).filter(s => s.label).map(s => `${s.text}=${s.label}`).join(' ');
  assert.equal(d('ripgrep-16.0.0-aarch64-apple-darwin.tar.gz'), 'ripgrep=name 16.0.0=version aarch64=Apple chip apple-darwin=Mac .tar.gz=compressed');
  assert.equal(d('termux-app_v0.118.3+github-debug_arm64-v8a.apk'), 'termux-app=name v0.118.3=version arm64-v8a=ARM 64-bit .apk=Android app');
  assert.equal(d('VSCodiumSetup-x64-1.143.17232.exe'), 'VSCodium=name Setup=installer x64=Intel/AMD 64-bit 1.143.17232=version .exe=program');
  assert.equal(d('nvim-win64.msi'), 'nvim=name win64=Windows 64-bit .msi=installer');
  assert.equal(d('draw.io-33.0.6-windows-installer.exe'), 'draw.io=name 33.0.6=version windows=Windows installer=installer .exe=program');
  assert.equal(d('RightFile_0.1.0_universal.dmg'), 'RightFile=name 0.1.0=version universal=any chip .dmg=disk image');
  assert.equal(d('jq-linux-amd64'), 'jq=name linux=Linux amd64=Intel/AMD 64-bit');
  const mac = decode('app-macos-arm64.dmg'); // segments carry what they say, so the app can tick the ones that match the device
  assert.deepEqual([mac[2].os, mac[4].arch, mac[5].os], ['macos', 'arm64', 'macos']);
});
