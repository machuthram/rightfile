// Search: #/?q=… (words) or #/?q=topic:… (a GitHub topic). Catalog matches first, then GitHub's own search.
import { useEffect, useMemo, useRef, useState } from 'react';
import { gh } from '@/lib/github.js';
import { fitOf, known, useCatalog, useDevice, type App } from '@/state';
import { EmptyState } from '@/components/ui/empty-state';
import { AppCard, AppGrid, CardSkeletons, GRID } from '@/components/rf/AppCard';
import { Problem } from '@/components/rf/Problem';

/** GitHub's repository search, 20 at a time, with "Show more". */
export function LiveSearch({ q, byStars = false, skip, level = 'h3' }: { q: string; byStars?: boolean; skip?: Set<string>; level?: 'h2' | 'h3' }) {
  const [items, setItems] = useState<App[]>([]), [page, setPage] = useState(1), [total, setTotal] = useState(0);
  const [state, setState] = useState<'loading' | 'done' | Error>('loading'), [attempt, setAttempt] = useState(0);
  const grid = useRef<HTMLDivElement>(null);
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
        if (page > 1) requestAnimationFrame(() => grid.current?.children[first]?.querySelector('a')?.focus());
      }, (e: Error) => live && setState(e));
    return () => { live = false; };
  }, [q, page, attempt]); // eslint-disable-line react-hooks/exhaustive-deps

  const shown = items.filter(it => !skip?.has(it.full));
  return (
    <>
      {shown.length > 0 && <div ref={grid} className={GRID}>{shown.map(it => <AppCard key={it.full} it={it} level={level} />)}</div>}
      {state === 'loading' && <div className={shown.length ? 'mt-3' : ''}><p role="status" className="sr-only">Searching GitHub…</p><CardSkeletons count={shown.length ? 3 : 6} /></div>}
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

export function Results({ q }: { q: string }) {
  const { device, noun } = useDevice();
  const c = useCatalog();
  const topic = /^topic:([\w-]+)$/i.exec(q)?.[1]?.toLowerCase();
  useEffect(() => { document.title = `${topic ? `Apps tagged ${topic}` : `Apps for ${q}`} on RightFile`; }, [q, topic]);
  const hits = useMemo(() => {
    if (!c) return [];
    const words = q.toLowerCase().split(/\s+/), rank = (a: App) => ({ yes: 2, maybe: 1 } as Record<string, number>)[fitOf(a, device) || ''] || 0;
    return Object.values(c.apps).filter(a => topic ? a.topics?.includes(topic)
      : words.every(w => `${a.full} ${a.description || ''} ${a.topics?.join(' ') || ''}`.toLowerCase().includes(w)))
      .sort((a, b) => rank(b) - rank(a) || b.stars - a.stars);
  }, [c, q, topic, device]);
  const yours = hits.filter(a => fitOf(a, device) === 'yes' || fitOf(a, device) === 'maybe').length;
  const skip = useMemo(() => new Set(hits.map(a => a.full)), [hits]);

  return (
    <div className="pt-10">
      <h1 tabIndex={-1} className="text-3xl font-semibold tracking-[-0.03em] outline-none">{topic ? `Apps tagged “${topic}”` : `Apps for “${q}”`}</h1>
      {c === undefined ? <div className="mt-6"><CardSkeletons /></div> : (
        <>
          {hits.length > 0 && (
            <section className="mt-6">
              <p className="mb-4 text-sm text-ink-subtle">{hits.length} with ready-made downloads, {yours} of them for your {noun}.</p>
              <AppGrid items={hits} level="h2" />
            </section>
          )}
          <section className="mt-12" aria-labelledby={hits.length ? 'more-title' : undefined}>
            {hits.length > 0 && <h2 id="more-title" className="mb-4 text-lg font-semibold tracking-[-0.02em]">More on GitHub</h2>}
            <LiveSearch q={topic ? `topic:${topic} archived:false` : `${q} in:name,description,topics archived:false`} byStars={!!topic} skip={skip} level={hits.length ? 'h3' : 'h2'} />
          </section>
        </>
      )}
    </div>
  );
}
