// An app's icon: its own (found by the catalog), its organization's logo, or a letter tile. Never a person's photo.
import { useState } from 'react';
import { MINE, avatar } from '@/lib/format';
import type { App } from '@/state';
import { cn } from '@/lib/utils';

const hue = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 11);

/** size: pixels requested from GitHub; className sets the shown size (e.g. size-14). */
export function AppIcon({ app, size, className }: { app: Pick<App, 'full' | 'icon' | 'org' | 'avatar'>; size: number; className?: string }) {
  const [broken, setBroken] = useState(false);
  const name = app.full.split('/')[1] || app.full;
  const src = MINE.test(app.full) ? 'icons/icon-512.png' : app.icon || (app.org ? avatar(app.avatar, size) : undefined);
  const tile = cn('relative block shrink-0 overflow-hidden rounded-[22.5%] [container-type:inline-size]',
    'after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:ring-1 after:ring-inset after:ring-[var(--tile-ring)]', className);
  if (src && !broken) return (
    <span className={cn(tile, 'bg-white')}>
      <img src={src} alt="" width={size} height={size} loading="lazy" decoding="async" onError={() => setBroken(true)} className="size-full object-contain" />
    </span>
  );
  const h = hue(name);
  return (
    <span aria-hidden="true" className={tile} style={{ background: `linear-gradient(150deg, hsl(${h} 72% 60%), hsl(${(h + 40) % 360} 62% 42%))` }}>
      <span className="flex size-full items-center justify-center text-[46cqw] font-semibold leading-none text-white">
        {(name.match(/[a-z0-9]/i)?.[0] || '?').toUpperCase()}
      </span>
    </span>
  );
}
