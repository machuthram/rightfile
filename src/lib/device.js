// Which system and chip is this device? Browsers differ in what they tell, so this returns a best guess and
// `sure: false` when it had to guess (the app then shows the guess and lets the person correct it).
export async function detectDevice(nav = globalThis.navigator, gpu = '', native = globalThis.__RIGHTFILE_DEVICE__) {
  if (native?.os && native.arch) return { os: native.os, arch: native.arch, sure: true }; // set by RightFile's own app (src-tauri)
  const ua = nav?.userAgent || '';
  const d = { os: null, arch: null, sure: false };
  if (/android/i.test(ua)) d.os = 'android';
  else if (/iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && nav.maxTouchPoints > 1)) d.os = 'ios'; // iPads ask for desktop sites
  else if (/windows/i.test(ua)) d.os = 'windows';
  else if (/macintosh|mac os x/i.test(ua)) d.os = 'macos';
  else d.os = 'linux'; // Linux, ChromeOS and anything unknown

  if (d.os === 'ios') return { os: 'ios', arch: 'arm64', sure: true };
  try { // Chrome, Edge and other Chromium browsers say the chip exactly
    const h = await nav.userAgentData?.getHighEntropyValues?.(['architecture', 'bitness']);
    const a = { arm: h?.bitness === '32' ? 'arm' : 'arm64', x86: h?.bitness === '32' ? 'x86' : 'x64' }[h?.architecture];
    if (a) return { ...d, arch: a, sure: true };
  } catch { /* not allowed: fall back to the user agent */ }
  if (d.os === 'macos') { // Safari and Firefox always say "Intel Mac"; the graphics chip tells the truth
    if (/apple m\d/i.test(gpu)) return { ...d, arch: 'arm64', sure: true };
    if (/intel|amd|radeon|nvidia/i.test(gpu)) return { ...d, arch: 'x64', sure: true };
    return { ...d, arch: 'arm64' }; // every Mac sold since 2021 has an Apple chip
  }
  const a = /aarch64|arm64/i.test(ua) ? 'arm64' : /armv\d|armv8l/i.test(ua) ? 'arm'
    : /x86_64|x64|win64|wow64|amd64/i.test(ua) ? 'x64' : /i[3-6]86/i.test(ua) ? 'x86' : null;
  if (a) return { ...d, arch: a, sure: true };
  return { ...d, arch: d.os === 'android' ? 'arm64' : 'x64' }; // the most common chip for that system
}
