// The top bar on every screen: the name, search (Bencho's Seek) and the device.
import { useRef } from 'react';
import { Laptop, Smartphone } from 'lucide-react';
import { deviceName } from '@/lib/match.js';
import { go, useDevice } from '@/state';
import { Seek } from '@/components/bencho/seek/Seek';
import { DeviceDialog, type DeviceDialogHandle } from './DeviceDialog';

export function Header() {
  const { device, chosen } = useDevice();
  const dialog = useRef<DeviceDialogHandle>(null);
  const guess = !device.sure && !chosen;
  const phone = device.os === 'android' || device.os === 'ios';

  return (
    <header className="sticky top-0 z-40 border-b border-hairline bg-canvas/85 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-4 sm:px-6">
        <a href="#/" translate="no" className="mr-auto flex items-center gap-2 rounded-md text-[15px] font-semibold tracking-[-0.01em]">
          <img src="icons/icon.svg" alt="" width={22} height={22} /><span className="brand-name transition-opacity">RightFile</span>
        </a>
        <div className="seek-slot"><Seek label="Search apps on GitHub" onSearch={q => go(`#/?${new URLSearchParams({ q })}`)} /></div>
        <button type="button" className="btn-secondary max-w-[46vw] gap-2" aria-haspopup="dialog" onClick={() => dialog.current?.open()}
          title={chosen ? 'Chosen by you. Tap to change.' : device.sure ? 'Detected. Tap to change.' : 'Best guess. Tap to check it.'}>
          {phone ? <Smartphone className="size-4 shrink-0" /> : <Laptop className="size-4 shrink-0" />}
          <span className="sr-only">Your device: </span><span className="truncate">{deviceName(device)}{guess ? '?' : ''}</span>
        </button>
      </div>
      <DeviceDialog ref={dialog} />
    </header>
  );
}
