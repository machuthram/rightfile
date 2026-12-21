// Search: #/search?q=… (words) or q=topic:… (a GitHub topic). Catalog matches first, then GitHub's own search.
import { useEffect, useMemo, useRef, useState } from 'react';
import { gh } from '@/lib/github.js';
import { fitOf, known, useCatalog, useDevice, type App } from '@/state';
import { EmptyState } from '@/components/ui/empty-state';
import { AppList, AppRow, LIST, RowSkeletons, Section } from '@/components/rf/AppRow';
import { Problem } from '@/components/rf/Problem';
import { CATEGORIES, CategoryTile, SearchForm, categoryHref } from '@/components/rf/Shell';

/** GitHub's repository search, 20 at a time, with "Show more". */
export function LiveSearch({ q, byStars = false, skip, level = 'h3' }: { q: string; byStars?: boolean; skip?: Set<string>; level?: 'h2' | 'h3' }) {
  const [items, setItems] = useState<App[]>([]), [page, setPage] = useState(1), [total, setTotal] = useState(0);
  const [state, setState] = useState<'loading' | 'done' | Error>('loading'), [attempt, setAttempt] = useState(0);
  const list = useRef<HTMLUListElement>(null);
  useEffect(() => { setItems([]); setPage(1); }, [q]);
  useEffect(() => {
    let live = true;
    setState('loading');
    gh(`search/repositories?${new URLSearchParams({ q, ...(byStars && { sort: 'stars', order: 'desc' }), per_page: '20', page: String(page) })}`)
      .then((r: { total: number; items: App[] }) => {
        if (!live) return;
        for (const it of r.items) known.set(it.full.toLowerCase(), it);
        const first = items.length;
        setItems(page === 1 ? r.items : [...items, ...r.items]); setTotal(r.total); setState('done');
        if (page > 1) requestAnimationFrame(() => list.current?.children[first]?.querySelector('a')?.focus());
      }, (e: Error) => live && setState(e));
    return () => { live = false; };
  }, [q, page, attempt]); // eslint-disable-line react-hooks/exhaustive-deps

  const shown = items.filter(it => !skip?.has(it.full));
  return (
    <>
      {shown.length > 0 && <ul ref={list} className={LIST}>{shown.map(it => <li key={it.full}><AppRow it={it} level={level} /></li>)}</ul>}
      {state === 'loading' && <div className={shown.length ? 'mt-3' : ''}><p role="status" className="sr-only">Searching GitHub…</p><RowSkeletons count={shown.length ? 3 : 9} /></div>}
      {state instanceof Error && <Problem error={state} retry={() => setAttempt(n => n + 1)} />}
      {state === 'done' && !items.length && (
        <EmptyState title={skip?.size ? 'Nothing more on GitHub' : 'Nothing found'} text={skip?.size ? undefined : 'Try other words, like “photo editor” or “podcast”.'} />
      )}
      {state === 'done' && page * 20 < Math.min(total, 1000) && (
        <button type="button" className="btn-secondary mx-auto mt-6 flex" onClick={() => setPage(page + 1)}>Show more</button>
      )}
    </>
  );
}

const IDEAS = ['markdown', 'podcast', 'screen recorder', 'pdf', 'vpn', 'self-hosted', 'music player', 'file manager'];

export function Search({ q }: { q?: string }) {
  const { device, noun } = useDevice();
  const c = useCatalog();
  const topic = q && /^topic:([\w-]+)$/i.exec(q)?.[1]?.toLowerCase();
  useEffect(() => { document.title = q ? `${topic ? `Apps tagged ${topic}` : `Apps for ${q}`} on RightFile` : 'Search RightFile'; }, [q, topic]);
  const hits = useMemo(() => {
    if (!c || !q) return [];
    const words = q.toLowerCase().split(/\s+/), rank = (a: App) => ({ yes: 2, maybe: 1 } as Record<string, number>)[fitOf(a, device) || ''] || 0;
    return Object.values(c.apps).filter(a => topic ? a.topics?.includes(topic)
      : words.every(w => `${a.full} ${a.description || ''} ${a.topics?.join(' ') || ''}`.toLowerCase().includes(w)))
      .sort((a, b) => rank(b) - rank(a) || b.stars - a.stars);
  }, [c, q, topic, device]);
  const yours = hits.filter(a => fitOf(a, device) === 'yes' || fitOf(a, device) === 'maybe').length;
  const skip = useMemo(() => new Set(hits.map(a => a.full)), [hits]);

  return (
    <>
      <h1 tabIndex={-1} className="mb-4 text-[30px] font-bold leading-tight tracking-[-0.02em] outline-none sm:text-[34px]">
        {!q ? 'Search' : topic ? `Apps tagged “${topic}”` : `Results for “${q}”`}
      </h1>
      <SearchForm q={q} autoFocus={!q} className="mb-8 lg:hidden" />
      {!q && (
        <div className="flex flex-col gap-8">
          <Section title="Try searching for">
            <ul className="flex flex-wrap gap-2">
              {IDEAS.map(w => <li key={w}><a href={`#/search?${new URLSearchParams({ q: w })}`} className="block rounded-full bg-surface-2 px-3.5 py-1.5 text-sm text-ink hover:bg-surface-3">{w}</a></li>)}
            </ul>
          </Section>
          <Section title="Categories">
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
              {CATEGORIES.map(n => <li key={n}><a href={categoryHref(n)} className="flex items-center gap-3 rounded-xl bg-surface-1 p-3 text-sm font-semibold hover:bg-surface-2"><CategoryTile name={n} className="size-8" />{n}</a></li>)}
            </ul>
          </Section>
        </div>
      )}
      {q && (c === undefined ? <RowSkeletons /> : (
        <div className="flex flex-col gap-8">
          {hits.length > 0 && (
            <Section title="In RightFile" className="border-t-0 pt-0" side={<span className="text-[13px] text-ink-subtle">{hits.length} apps, {yours} for your {noun}</span>}>
              <AppList items={hits} level="h3" />
            </Section>
          )}
          <Section title="More on GitHub" className={hits.length ? '' : 'border-t-0 pt-0'}>
            <LiveSearch q={topic ? `topic:${topic} archived:false` : `${q} in:name,description,topics archived:false`} byStars={!!topic} skip={skip} level="h3" />
          </Section>
        </div>
      ))}
    </>
  );
}
