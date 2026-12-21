// The store's frame: a sidebar with search and categories on wide screens; a top bar and a tab bar on phones.
import { Clapperboard, Code2, Compass, Download, Gamepad2, Image, KeyRound, LayoutGrid, Laptop, Monitor, Music, NotebookPen, Search, Share2, Shield, Smartphone, SquareTerminal, type LucideIcon } from 'lucide-react';
import { SHELVES } from '@/lib/catalog.js';
import { deviceName } from '@/lib/match.js';
import { go, useDevice } from '@/state';
import { cn } from '@/lib/utils';

export const CATEGORIES = (SHELVES as [string, string][]).map(([n]) => n);
const LOOK: Record<string, [LucideIcon, string]> = {
  Notes: [NotebookPen, '#d4900a'], Music: [Music, '#e5487f'], Video: [Clapperboard, '#e5484d'], Photos: [Image, '#12a594'],
  Passwords: [KeyRound, '#6e56cf'], 'File sharing': [Share2, '#0588f0'], Privacy: [Shield, '#2f9a5e'], Downloaders: [Download, '#ef6b1a'],
  Emulators: [Gamepad2, '#8e4ec6'], 'Developer tools': [Code2, '#3e63dd'], 'Command line': [SquareTerminal, '#525866'],
  Android: [Smartphone, '#3d9a50'], Desktop: [Monitor, '#0d74ce'],
};
export const categoryHref = (n: string) => `#/?${new URLSearchParams({ shelf: n })}`;

export function CategoryTile({ name, className }: { name: string; className?: string }) {
  const [Icon, color] = LOOK[name] || [LayoutGrid, '#525866'];
  return (
    <span aria-hidden="true" className={cn('flex shrink-0 items-center justify-center rounded-[28%] text-white', className)} style={{ background: color }}>
      <Icon className="size-[56%]" strokeWidth={2} />
    </span>
  );
}

export function SearchForm({ q = '', autoFocus, className }: { q?: string; autoFocus?: boolean; className?: string }) {
  return (
    <form role="search" className={cn('relative', className)} onSubmit={e => {
      e.preventDefault();
      const v = new FormData(e.currentTarget).get('q')?.toString().trim();
      if (v) go(`#/search?${new URLSearchParams({ q: v })}`);
    }}>
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-subtle" aria-hidden="true" />
      <input key={q} name="q" type="search" defaultValue={q} autoFocus={autoFocus} enterKeyHint="search" autoComplete="off"
        aria-label="Search apps on GitHub" placeholder="Search apps" className="search-field" />
    </form>
  );
}

function DeviceButton({ open, compact }: { open: () => void; compact?: boolean }) {
  const { device, chosen } = useDevice();
  const guess = !device.sure && !chosen, phone = device.os === 'android' || device.os === 'ios';
  const Icon = phone ? Smartphone : Laptop;
  return (
    <button type="button" aria-haspopup="dialog" onClick={open}
      title={chosen ? 'Chosen by you. Tap to change.' : device.sure ? 'Detected. Tap to change.' : 'Best guess. Tap to check it.'}
      className={cn('flex min-w-0 items-center gap-2 rounded-lg text-left text-ink-muted hover:bg-surface-2 hover:text-ink', compact ? 'h-9 max-w-[52vw] px-2.5 text-[13px]' : 'w-full px-3 py-2 text-sm')}>
      <Icon className="size-4 shrink-0" aria-hidden="true" />
      <span className="min-w-0">
        {!compact && <span className="block text-xs text-ink-subtle">Showing files for</span>}
        <span className="sr-only">Your device: </span><span className="block truncate font-medium text-ink">{deviceName(device)}{guess ? '?' : ''}</span>
      </span>
    </button>
  );
}

const Brand = ({ className }: { className?: string }) => (
  <a href="#/" translate="no" className={cn('flex items-center gap-2.5 rounded-lg font-bold tracking-[-0.01em]', className)}>
    <img src="icons/icon.svg" alt="" width={28} height={28} className="size-7" />RightFile
  </a>
);

export type Place = 'discover' | 'categories' | 'search' | string; // a category's name when on one

export function Sidebar({ place, q, openDevice }: { place: Place; q?: string; openDevice: () => void }) {
  const item = (on: boolean) => cn('flex items-center gap-3 rounded-lg px-2.5 py-1.5 text-[15px]', on ? 'bg-surface-3 font-semibold text-ink' : 'text-ink-muted hover:bg-surface-2 hover:text-ink');
  return (
    <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-hairline bg-surface-1 lg:flex">
      <Brand className="mx-5 mb-4 mt-5 self-start text-[18px]" />
      <SearchForm q={q} className="mx-3" />
      <nav aria-label="Store" className="mt-3 flex-1 overflow-y-auto px-3 pb-4">
        <a href="#/" aria-current={place === 'discover' ? 'page' : undefined} className={item(place === 'discover')}>
          <Compass className="size-[22px] text-brand-text" aria-hidden="true" />Discover
        </a>
        <h2 className="px-2.5 pb-1.5 pt-5 text-xs font-semibold text-ink-subtle">Categories</h2>
        <ul className="flex flex-col gap-px">
          {CATEGORIES.map(n => (
            <li key={n}><a href={categoryHref(n)} aria-current={place === n ? 'page' : undefined} className={item(place === n)}><CategoryTile name={n} className="size-[22px]" />{n}</a></li>
          ))}
        </ul>
      </nav>
      <div className="border-t border-hairline p-3"><DeviceButton open={openDevice} /></div>
    </aside>
  );
}

export function TopBar({ openDevice }: { openDevice: () => void }) {
  return (
    <header className="sticky top-0 z-30 flex h-12 items-center justify-between gap-3 border-b border-hairline bg-canvas/85 px-4 backdrop-blur-md sm:px-6 lg:hidden">
      <Brand className="text-[16px]" />
      <DeviceButton open={openDevice} compact />
    </header>
  );
}

export function TabBar({ place }: { place: Place }) {
  const tabs: [string, string, LucideIcon, boolean][] = [
    ['#/', 'Discover', Compass, place === 'discover'],
    ['#/categories', 'Categories', LayoutGrid, place === 'categories' || CATEGORIES.includes(place)],
    ['#/search', 'Search', Search, place === 'search'],
  ];
  return (
    <nav aria-label="Store" className="fixed inset-x-0 bottom-0 z-30 border-t border-hairline bg-canvas/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden">
      <ul className="mx-auto flex max-w-md">
        {tabs.map(([href, label, Icon, on]) => (
          <li key={href} className="flex-1">
            <a href={href} aria-current={on ? 'page' : undefined} className={cn('flex h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-medium', on ? 'text-brand-text' : 'text-ink-subtle')}>
              <Icon className="size-6" strokeWidth={on ? 2.2 : 1.8} aria-hidden="true" />{label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
