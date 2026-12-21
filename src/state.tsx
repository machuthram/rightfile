// App-wide state: the device (detected, or picked by the person), the daily catalog, and the hash route.
import { createContext, useCallback, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { detectDevice } from '@/lib/device.js';
import { deviceNoun } from '@/lib/match.js';
import { loadCatalog, DEVICES, fitOn } from '@/lib/catalog.js';

export type Device = { os: string; arch: string; sure?: boolean };
export type Fit = 'yes' | 'maybe' | 'no' | null;
export type App = {
  full: string; description?: string; homepage?: string; stars: number; forks?: number; language?: string; avatar?: string; icon?: string; org?: boolean;
  archived?: boolean; pushed?: string; license?: string; topics?: string[]; fits?: string; tag?: string; released?: string;
};
export type Catalog = {
  devices: string[]; apps: Record<string, App>; shelves: [string, string[]][];
  featured: { full: string; files: string[]; shot?: string }[];
};

// ---- the device ----
const picked = (): Device | null => { try { return JSON.parse(localStorage.getItem('device') || 'null'); } catch { return null; } };
function gpuName() { // only asked on Macs, whose browsers otherwise hide the chip
  try {
    const gl = document.createElement('canvas').getContext('webgl');
    const ext = gl?.getExtension('WEBGL_debug_renderer_info');
    return String(gl?.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '');
  } catch { return ''; }
}

type DeviceState = { device: Device; auto: Device; chosen: boolean; noun: string; pick: (d: Device | null) => void };
const DeviceContext = createContext<DeviceState | null>(null);

export function DeviceProvider({ children }: { children: ReactNode }) {
  const [auto, setAuto] = useState<Device | null>(null);
  const [mine, setMine] = useState<Device | null>(picked);
  useEffect(() => { detectDevice(navigator, /Macintosh/.test(navigator.userAgent) ? gpuName() : '').then(setAuto); }, []);
  const pick = useCallback((d: Device | null) => {
    if (d) localStorage.setItem('device', JSON.stringify({ ...d, sure: true }));
    else localStorage.removeItem('device');
    setMine(d && { ...d, sure: true });
  }, []);
  if (!auto) return null; // detection takes a few milliseconds; nothing is drawn with a wrong device
  const device = mine || auto;
  return <DeviceContext value={{ device, auto, chosen: !!mine, noun: deviceNoun(device.os), pick }}>{children}</DeviceContext>;
}
export const useDevice = () => useContext(DeviceContext)!;

// ---- the catalog: shelves built once a day, with which devices each app has a file for ----
export const known = new Map<string, App>(); // projects already seen: opening one costs no extra request
const catalogPromise: Promise<Catalog | null> = loadCatalog().then((c: Catalog | null) => {
  if (c?.devices?.join() !== DEVICES.join()) return null; // made by another version of the rules
  for (const a of Object.values(c!.apps)) known.set(a.full.toLowerCase(), a);
  return c;
});
let catalogValue: Catalog | null | undefined;
catalogPromise.then(c => { catalogValue = c; });
/** undefined while loading, null when there is no catalog (the screens then search GitHub live) */
export function useCatalog() {
  const [c, setC] = useState(catalogValue);
  useEffect(() => { if (c === undefined) catalogPromise.then(setC); }, [c]);
  return c;
}
export const whenCatalog = () => catalogPromise;
export const fitOf = (app: App | undefined, device: Device): Fit => fitOn(app, device);

// ---- the route: #/ (home), #/?shelf=…, #/?q=…, #/owner/repo, #/app ----
const subscribe = (f: () => void) => { addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); };
export const useHash = () => useSyncExternalStore(subscribe, () => location.hash);
export const go = (hash: string) => { if (location.hash === hash) dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = hash; };
