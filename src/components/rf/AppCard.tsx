// One app in a list, the grid that pages through a list, and its loading placeholders.
import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Check, Clock, Star, Tag } from 'lucide-react';
import { systemsOf } from '@/lib/catalog.js';
import { MINE, ago, avatar, compact, pageOf, noPhoto } from '@/lib/format';
import { fitOf, useCatalog, useDevice, type App } from '@/state';
import { Skeleton, SkeletonText } from '@/components/boardui/skeleton';
import { cn } from '@/lib/utils';

export const SYSTEMS: Record<string, string> = { windows: 'Windows', macos: 'Mac', linux: 'Linux', android: 'Android', ios: 'iPhone' };

function Plates({ app }: { app: App }) {
  const { device } = useDevice();
  const f = fitOf(app, device), others = (systemsOf(app) as string[]).filter(s => s !== device.os);
  return (
    <ul className="flex flex-wrap gap-1.5 text-xs" aria-label="Runs on">
      {(f === 'yes' || f === 'maybe') && (
        <li className={cn('flex items-center gap-1 rounded-full border px-2 py-0.5 font-medium', f === 'yes' ? 'border-match/40 bg-match/10 text-match' : 'border-hairline-strong text-ink-muted')}>
          {f === 'yes' ? <Check className="size-3" strokeWidth={2.5} /> : <AlertTriangle className="size-3" />}
          {SYSTEMS[device.os]}<span className="sr-only">{f === 'yes' ? ' (yours)' : ' (might work on yours)'}</span>
        </li>
      )}
      {others.map(s => <li key={s} className="rounded-full border border-hairline px-2 py-0.5 text-ink-subtle">{SYSTEMS[s]}</li>)}
    </ul>
  );
}

export function AppCard({ it, level = 'h3' }: { it: App; level?: 'h2' | 'h3' }) {
  const { noun } = useDevice();
  const cat = useCatalog();
  const [owner, name] = it.full.split('/'), app = cat?.apps[it.full];
  const H = level;
  return (
    <article className="group relative flex gap-3.5 rounded-xl border border-hairline bg-surface-1 p-4 transition-colors hover:border-hairline-strong hover:bg-surface-2">
      <img className="size-10 shrink-0 rounded-[9px] bg-surface-3" src={avatar(it.avatar, 40) || 'icons/icon.svg'} onError={noPhoto} alt="" width={40} height={40} loading="lazy" />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="min-w-0">
          <H className="truncate text-[15px] font-medium leading-5 tracking-[-0.01em]">
            <a href={pageOf(it.full)} translate="no" className="outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:outline-2 focus-visible:after:outline-lavender">{name}</a>
          </H>
          {!MINE.test(it.full) && <p className="truncate text-[13px] text-ink-subtle" translate="no">{owner}</p>}
        </div>
        {it.description && <p className="line-clamp-2 text-[13px] leading-[1.45] text-ink-muted">{it.description}</p>}
        <div className="mt-auto flex flex-col gap-2.5 pt-1">
          {app ? <Plates app={app} /> : <p className="text-xs text-ink-subtle">Open it to see if it runs on your {noun}.</p>}
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-subtle">
            <span className="flex items-center gap-1"><Star className="size-3.5" />{compact(it.stars)}<span className="sr-only"> stars</span></span>
            {app?.tag && <span className="flex min-w-0 items-center gap-1"><Tag className="size-3.5 shrink-0" /><span className="sr-only">Version </span><span className="truncate font-mono" translate="no">{app.tag}</span></span>}
            {(app?.released || it.pushed) && <span className="flex items-center gap-1"><Clock className="size-3.5" />{app?.released ? `Released ${ago(app.released)}` : `Updated ${ago(it.pushed!)}`}</span>}
          </p>
        </div>
      </div>
    </article>
  );
}

export const GRID = 'grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3';
const PAGE = 24;

/** A list of apps shown 24 at a time; "Show more" moves focus to the first new app. */
export function AppGrid({ items, level = 'h3' }: { items: App[]; level?: 'h2' | 'h3' }) {
  const [shown, setShown] = useState(PAGE);
  const grid = useRef<HTMLDivElement>(null), focusFrom = useRef(-1);
  useEffect(() => setShown(PAGE), [items]);
  useEffect(() => {
    if (focusFrom.current < 0) return;
    grid.current?.children[focusFrom.current]?.querySelector('a')?.focus();
    focusFrom.current = -1;
  }, [shown]);
  const rest = items.length - shown;
  return (
    <>
      <div ref={grid} className={GRID}>{items.slice(0, shown).map(it => <AppCard key={it.full} it={it} level={level} />)}</div>
      {rest > 0 && (
        <button type="button" className="btn-secondary mx-auto mt-6 flex" onClick={() => { focusFrom.current = shown; setShown(shown + PAGE); }}>
          Show {Math.min(PAGE, rest)} more
        </button>
      )}
    </>
  );
}

export function CardSkeletons({ count = 6 }: { count?: number }) {
  return (
    <div className={GRID} aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="flex gap-3.5 rounded-xl border border-hairline bg-surface-1 p-4">
          <Skeleton className="size-10 shrink-0" />
          <div className="flex flex-1 flex-col gap-3">
            <Skeleton shape="text" className="h-3.5 w-2/5" />
            <SkeletonText lines={2} lineClassName="h-3" />
            <Skeleton shape="text" className="h-5 w-24 rounded-full" />
          </div>
        </div>
      ))}
    </div>
  );
}
