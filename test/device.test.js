import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectDevice } from '../src/lib/device.js';

const hints = (architecture, bitness = '64') => ({ getHighEntropyValues: async () => ({ architecture, bitness }) });
const UA = {
  winChrome: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  winFirefox: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0',
  macSafari: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15',
  iphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
  androidChrome: 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  androidFirefox: 'Mozilla/5.0 (Android 14; Mobile; rv:133.0) Gecko/133.0 Firefox/133.0',
  linuxFirefoxArm: 'Mozilla/5.0 (X11; Linux aarch64; rv:133.0) Gecko/20100101 Firefox/133.0',
  linuxChrome: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  piFirefox: 'Mozilla/5.0 (X11; Linux armv7l; rv:128.0) Gecko/20100101 Firefox/128.0',
};

test('detects system and chip', async () => {
  const cases = [
    [{ userAgent: UA.winChrome, userAgentData: hints('x86') }, '', { os: 'windows', arch: 'x64', sure: true }],
    [{ userAgent: UA.winChrome, userAgentData: hints('arm') }, '', { os: 'windows', arch: 'arm64', sure: true }],
    [{ userAgent: UA.winFirefox }, '', { os: 'windows', arch: 'x64', sure: true }],
    [{ userAgent: UA.macSafari, maxTouchPoints: 0 }, 'Apple GPU', { os: 'macos', arch: 'arm64', sure: false }],
    [{ userAgent: UA.macSafari, maxTouchPoints: 0 }, 'Apple M2 Pro', { os: 'macos', arch: 'arm64', sure: true }],
    [{ userAgent: UA.macSafari, maxTouchPoints: 0 }, 'Intel(R) Iris(TM) Plus Graphics', { os: 'macos', arch: 'x64', sure: true }],
    [{ userAgent: UA.macSafari, maxTouchPoints: 5 }, '', { os: 'ios', arch: 'arm64', sure: true }], // iPad asking for the desktop site
    [{ userAgent: UA.iphone }, '', { os: 'ios', arch: 'arm64', sure: true }],
    [{ userAgent: UA.androidChrome, userAgentData: hints('') }, '', { os: 'android', arch: 'arm64', sure: false }],
    [{ userAgent: UA.androidFirefox }, '', { os: 'android', arch: 'arm64', sure: false }],
    [{ userAgent: UA.linuxFirefoxArm }, '', { os: 'linux', arch: 'arm64', sure: true }],
    [{ userAgent: UA.linuxChrome, userAgentData: hints('arm') }, '', { os: 'linux', arch: 'arm64', sure: true }], // Chrome's UA always says x86_64
    [{ userAgent: UA.piFirefox }, '', { os: 'linux', arch: 'arm', sure: true }],
    [{ userAgent: UA.winChrome, userAgentData: { getHighEntropyValues: () => Promise.reject(new Error('blocked')) } }, '', { os: 'windows', arch: 'x64', sure: true }],
  ];
  for (const [nav, gpu, want] of cases) assert.deepEqual(await detectDevice(nav, gpu, null), want, nav.userAgent.slice(13, 60));
});

test('trusts the native app about its own device', async () => {
  assert.deepEqual(await detectDevice({ userAgent: UA.androidChrome }, '', { os: 'android', arch: 'x64' }), { os: 'android', arch: 'x64', sure: true });
});
