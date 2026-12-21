// Store-style lists: one app per row with its "Get" pill, shelves that scroll sideways, and their loading placeholders.
import { useEffect, useId, useRef, useState, type ReactNode, type RefObject } from 'react';
import { ChevronLeft, ChevronRight, Star } from 'lucide-react';
import { MINE, compact, pageOf } from '@/lib/format';
import { fitOf, useCatalog, useDevice, type App } from '@/state';
import { Skeleton, SkeletonText } from '@/components/boardui/skeleton';
import { AppIcon } from './AppIcon';
import { cn } from '@/lib/utils';

export const SYSTEMS: Record<string, string> = { windows: 'Windows', macos: 'Mac', linux: 'Linux', android: 'Android', ios: 'iPhone' };

/** The pill on the right of a row. The whole row is the link; the pill only says what the page will offer. */
export function Get({ app }: { app: App | undefined }) {
  const { device } = useDevice();
  const f = app?.fits ? fitOf(app, device) : null;
  if (f === 'no') return <span className="w-[4.25rem] shrink-0 text-center text-[11px] leading-tight text-ink-subtle">Not for {SYSTEMS[device.os]}</span>;
  return <span aria-hidden="true" className={cn('get', f !== 'yes' && 'get-quiet')}>{f ? 'Get' : 'View'}</span>;
}

export function AppRow({ it, rank, divider = true, level = 'h3' }: { it: App; rank?: number; divider?: boolean; level?: 'h2' | 'h3' }) {
  const { device, noun } = useDevice();
  const cat = useCatalog();
  const app = cat?.apps[it.full] || it, [owner, name] = it.full.split('/');
  const f = app.fits ? fitOf(app, device) : null;
  const H = level;
  return (
    <article className="group relative flex items-center gap-3.5">
      {rank != null && <span className="w-5 shrink-0 text-center text-[17px] font-semibold tabular-nums text-ink-subtle">{rank}</span>}
      <AppIcon app={app} size={64} className="size-14" />
      <div className={cn('flex min-h-[4.75rem] min-w-0 flex-1 items-center gap-3 py-2.5', divider && 'border-b border-hairline')}>
        <div className="min-w-0 flex-1">
          <H className="truncate text-[15px] font-semibold leading-5">
            <a href={pageOf(it.full)} translate="no" className="outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:outline-2 focus-visible:after:outline-brand">{name}</a>
          </H>
          <p className="line-clamp-1 text-[13px] leading-5 text-ink-subtle">{it.description || (!MINE.test(it.full) && owner)}</p>
          <p className="mt-0.5 flex min-w-0 items-center gap-1 text-xs text-ink-subtle">
            <Star className="size-3 shrink-0" aria-hidden="true" />{compact(it.stars)}<span className="sr-only"> stars</span>
            {f && <span className="sr-only">. {f === 'yes' ? `Has a file for your ${noun}` : f === 'maybe' ? `Might work on your ${noun}` : `No file for your ${noun}`}.</span>}
          </p>
        </div>
        <Get app={app} />
      </div>
    </article>
  );
}

/** Back and forward buttons for a sideways list, shown where there is a pointer to use them. */
export function RailButtons({ rail, label }: { rail: RefObject<HTMLUListElement | null>; label: string }) {
  const by = (d: number) => rail.current?.scrollBy({ left: d * rail.current.clientWidth * 0.9, behavior: 'smooth' });
  const btn = 'hidden size-8 items-center justify-center rounded-full bg-surface-2 text-ink-muted hover:bg-surface-3 hover:text-ink [@media(pointer:fine)]:flex';
  return (
    <>
      <button type="button" className={btn} aria-label={`Scroll ${label} back`} onClick={() => by(-1)}><ChevronLeft className="size-4" /></button>
      <button type="button" className={btn} aria-label={`Scroll ${label} forward`} onClick={() => by(1)}><ChevronRight className="size-4" /></button>
    </>
  );
}

/** A titled section with a hairline above it, like a store's. */
export function Section({ title, id, side, children, className }: { title: ReactNode; id?: string; side?: ReactNode; children: ReactNode; className?: string }) {
  const auto = useId(), hid = id || auto;
  return (
    <section aria-labelledby={hid} className={cn('border-t border-hairline pt-5', className)}>
      <div className="mb-3 flex items-center justify-between gap-4">
        <h2 id={hid} className="text-[20px] font-bold leading-tight tracking-[-0.01em]">{title}</h2>
        {side && <div className="flex shrink-0 items-center gap-1.5">{side}</div>}
      </div>
      {children}
    </section>
  );
}

const chunk = <T,>(xs: T[], n: number) => Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n));

/** A shelf: columns of three rows that scroll sideways, with "See all". */
export function Shelf({ title, href, apps, ranked }: { title: string; href?: string; apps: App[]; ranked?: boolean }) {
  const rail = useRef<HTMLUListElement>(null);
  if (!apps.length) return null;
  return (
    <Section title={title} side={<>
      {href && <a href={href} className="mr-2 rounded text-[15px] text-brand-text hover:underline" aria-label={`See all ${title} apps`}>See all</a>}
      {apps.length > 6 && <RailButtons rail={rail} label={title} />}
    </>}>
      <ul ref={rail} className="rail -mx-4 scroll-px-4 px-4 sm:-mx-6 sm:scroll-px-6 sm:px-6 lg:mx-0 lg:scroll-px-0 lg:px-0">
        {chunk(apps, 3).map((col, c) => (
          <li key={c} className="w-[min(84vw,22rem)] shrink-0 md:w-[calc((100%-1rem)/2)] xl:w-[calc((100%-2rem)/3)]">
            {col.map((it, r) => <AppRow key={it.full} it={it} rank={ranked ? c * 3 + r + 1 : undefined} divider={r < col.length - 1} />)}
          </li>
        ))}
      </ul>
    </Section>
  );
}

export const LIST = 'grid grid-cols-1 gap-x-8 md:grid-cols-2 xl:grid-cols-3';
const PAGE = 30;

/** A long list of apps shown 30 at a time; "Show more" moves focus to the first new app. */
export function AppList({ items, level = 'h3' }: { items: App[]; level?: 'h2' | 'h3' }) {
  const [shown, setShown] = useState(PAGE);
  const list = useRef<HTMLUListElement>(null), focusFrom = useRef(-1);
  useEffect(() => setShown(PAGE), [items]);
  useEffect(() => {
    if (focusFrom.current < 0) return;
    list.current?.children[focusFrom.current]?.querySelector('a')?.focus();
    focusFrom.current = -1;
  }, [shown]);
  const rest = items.length - shown;
  return (
    <>
      <ul ref={list} className={LIST}>{items.slice(0, shown).map(it => <li key={it.full}><AppRow it={it} level={level} /></li>)}</ul>
      {rest > 0 && (
        <button type="button" className="btn-secondary mx-auto mt-6 flex" onClick={() => { focusFrom.current = shown; setShown(shown + PAGE); }}>
          Show {Math.min(PAGE, rest)} more
        </button>
      )}
    </>
  );
}

export function RowSkeletons({ count = 9 }: { count?: number }) {
  return (
    <div className={LIST} aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="flex items-center gap-3.5 py-2.5">
          <Skeleton className="size-14 shrink-0 rounded-[22.5%]" />
          <div className="flex flex-1 flex-col gap-2"><Skeleton shape="text" className="h-3.5 w-2/5" /><SkeletonText lines={1} lineClassName="h-3" /></div>
          <Skeleton className="h-7 w-[4.25rem] rounded-full" />
        </div>
      ))}
    </div>
  );
}
