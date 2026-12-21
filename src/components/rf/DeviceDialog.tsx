// "Your device": shows what was detected and lets the person pick their system and chip.
// A native <dialog> (focus trap, Esc, inert page) with the transitions.dev modal motion on its panel.
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react';
import { CHIPS as ALL_CHIPS, OS_NAMES, deviceName } from '@/lib/match.js';
import { useDevice } from '@/state';

const CHIPS = ALL_CHIPS as Record<string, Record<string, string>>;

export type DeviceDialogHandle = { open: () => void };
const CLOSE_MS = 150; // --modal-close-dur

export function DeviceDialog({ ref }: { ref: Ref<DeviceDialogHandle> }) {
  const { device, auto, pick } = useDevice();
  const dialog = useRef<HTMLDialogElement>(null), panel = useRef<HTMLFormElement>(null);
  const [os, setOs] = useState(device.os), [chip, setChip] = useState(device.arch);
  const chips = CHIPS[os];

  useImperativeHandle(ref, () => ({
    open() {
      setOs(device.os); setChip(device.arch);
      dialog.current!.showModal();
      requestAnimationFrame(() => { panel.current!.classList.remove('is-closing'); panel.current!.classList.add('is-open'); });
    },
  }), [device]);

  const close = (then?: () => void) => {
    const p = panel.current!;
    p.classList.replace('is-open', 'is-closing');
    setTimeout(() => { p.classList.remove('is-closing'); dialog.current!.close(); then?.(); }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : CLOSE_MS);
  };
  useEffect(() => { // Esc: play the closing motion too, instead of the browser's instant close
    const d = dialog.current!;
    const onCancel = (e: Event) => { e.preventDefault(); close(); };
    d.addEventListener('cancel', onCancel);
    return () => d.removeEventListener('cancel', onCancel);
  });

  return (
    <dialog ref={dialog} aria-labelledby="device-title" className="device-dialog m-auto w-[min(26rem,calc(100vw-2rem))] bg-transparent p-0 text-ink backdrop:bg-black/60"
      onClick={e => { if (e.target === dialog.current) close(); }}>
      <form ref={panel} className="t-modal flex flex-col gap-5 rounded-2xl border border-hairline-strong bg-surface-2 p-6"
        onSubmit={e => { e.preventDefault(); close(() => pick({ os, arch: chips[chip] ? chip : Object.keys(chips)[0] })); }}>
        <div>
          <h2 id="device-title" className="text-xl font-semibold tracking-[-0.02em]">Your device</h2>
          <p className="mt-1.5 text-sm text-ink-subtle">Detected: {deviceName(auto)}{auto.sure ? '' : ' (a guess: your browser doesn’t say exactly)'}.</p>
        </div>
        <label className="field">System
          <select value={os} onChange={e => { setOs(e.target.value); setChip(Object.keys(CHIPS[e.target.value])[0]); }}>
            {Object.entries(OS_NAMES as Record<string, string>).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </label>
        <label className="field">Chip
          <select value={chips[chip] ? chip : Object.keys(chips)[0]} onChange={e => setChip(e.target.value)}>
            {Object.entries(chips).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </label>
        <div className="flex flex-wrap justify-end gap-2 pt-1">
          <button type="button" className="btn-ghost mr-auto" onClick={() => close(() => pick(null))}>Detect again</button>
          <button type="button" className="btn-secondary" onClick={() => close()}>Cancel</button>
          <button type="submit" className="btn-primary">Use this</button>
        </div>
      </form>
    </dialog>
  );
}
