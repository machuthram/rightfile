// Home: the pick of the day and the shelves; #/?shelf=… is one shelf.
import { useEffect, useMemo, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { SHELVES, shelfQuery } from '@/lib/catalog.js';
import { MINE, avatar, https, pageOf, noPhoto } from '@/lib/format';
import { fitOf, go, useCatalog, useDevice, type App, type Catalog } from '@/state';
import { Tabs, TabsList, TabsTrigger } from '@/components/motion/tabs';
import { EmptyState } from '@/components/ui/empty-state';
import { AppGrid, CardSkeletons } from '@/components/rf/AppCard';
import { Decoder } from '@/components/rf/Decoder';
import { LiveSearch } from './Results';

// Popular: the most-starred app of every shelf, then the next of each, and so on, so no one kind of app fills the front page.
function popular(c: Catalog) {
  const out: App[] = [], seen = new Set<string>();
  for (let batch: (App | null)[] = [null]; batch.length;) {
    batch = c.shelves.map(([, l]) => l.find(f => c.apps[f] && !seen.has(f))).filter((f): f is string => !!f && !seen.has(f) && !!seen.add(f)).map(f => c.apps[f]);
    out.push(...(batch as App[]).sort((a, b) => b.stars - a.stars));
  }
  return out;
}
const POPULAR: Record<string, string> = { android: 'topic:android-app', ios: 'topic:ios-app', macos: 'topic:macos-app' }; // without the catalog; others: desktop apps
const NAMES = ['Popular', ...(SHELVES as [string, string][]).map(([n]) => n)];

function Pick({ c }: { c: Catalog }) {
  const { device, noun } = useDevice();
  const i = c.devices.indexOf(`${device.os}/${device.arch}`), all = c.featured.filter(f => f.files[i] && c.apps[f.full]);
  const [shot, setShot] = useState(true);
  if (!all.length) return null;
  const f = all[Math.floor(Date.now() / 864e5) % all.length], app = c.apps[f.full], [owner, name] = f.full.split('/');
  return (
    <article aria-labelledby="pick-name" className="overflow-hidden rounded-2xl border border-hairline bg-surface-1 shadow-[inset_0_1px_0_rgb(255_255_255/0.04)]">
      {shot && https(f.shot) && (
        <a href={pageOf(f.full)} tabIndex={-1} aria-hidden="true" className="block border-b border-hairline bg-surface-2">
          <img src={f.shot} alt="" decoding="async" className="aspect-[16/8] w-full object-cover object-top" onError={() => setShot(false)} />
        </a>
      )}
      <div className="flex flex-col gap-4 p-5 sm:p-6">
        <div className="flex items-center gap-3">
          <img className="size-11 rounded-[10px] bg-surface-3" src={avatar(app.avatar, 44) || 'icons/icon.svg'} onError={noPhoto} alt="" width={44} height={44} />
          <div className="min-w-0">
            <p className="text-xs text-ink-subtle">Today’s pick</p>
            <h2 id="pick-name" translate="no" className="truncate text-lg font-semibold tracking-[-0.02em]">{name}</h2>
          </div>
        </div>
        {app.description && <p className="line-clamp-2 text-sm text-ink-muted">{app.description}{!MINE.test(f.full) && <span className="text-ink-subtle"> By {owner}.</span>}</p>}
        <div className="rounded-xl border border-hairline bg-canvas/60 p-4">
          <p className="mb-3 text-xs text-ink-subtle">The file for your {noun}</p>
          <Decoder name={f.files[i]} />
        </div>
        <a className="btn-primary self-start" href={pageOf(f.full)}>Get {name}<ArrowRight className="size-4" /></a>
      </div>
    </article>
  );
}

export function Home({ params }: { params: URLSearchParams }) {
  const { device, noun } = useDevice();
  const c = useCatalog();
  const shelf = NAMES.includes(params.get('shelf') || '') ? params.get('shelf')! : '';
  const [only, setOnly] = useState(() => (localStorage.getItem('onlyMine') ?? (device.os === 'ios' ? '0' : '1')) === '1');
  useEffect(() => { document.title = shelf ? `${shelf} apps on RightFile` : 'RightFile: open-source apps, the right download for your device'; }, [shelf]);

  const apps = useMemo(() => !c ? [] : shelf
    ? (c.shelves.find(([n]) => n === shelf)?.[1] || []).map(f => c.apps[f]).filter(Boolean)
    : popular(c), [c, shelf]);
  const fits = useMemo(() => apps.filter(a => fitOf(a, device) === 'yes' || fitOf(a, device) === 'maybe')
    .sort((a, b) => Number(fitOf(b, device) === 'yes') - Number(fitOf(a, device) === 'yes')), [apps, device]);
  const list = only ? fits : apps;

  return (
    <>
      {!shelf && (
        <section className="grid items-center gap-10 pb-14 pt-10 sm:pt-16 lg:grid-cols-[1.05fr_1fr] lg:gap-14">
          <div>
            <h1 tabIndex={-1} className="max-w-[16ch] text-[clamp(2.25rem,5.4vw,3.6rem)] font-semibold leading-[1.04] tracking-[-0.035em] outline-none">
              Every open-source app on GitHub, with the right file for your {noun}.
            </h1>
            <p className="mt-5 max-w-[46ch] text-[17px] leading-relaxed text-ink-muted">
              RightFile reads each project’s downloads and picks the one made for your system and chip. Plain rules that run on your device: no account, nothing tracked.
            </p>
          </div>
          {c === undefined ? <div className="h-80 rounded-2xl border border-hairline bg-surface-1" /> : c && <Pick c={c} />}
        </section>
      )}

      <section aria-labelledby="shelf-title" className={shelf ? 'pt-8' : ''}>
        <div className="mb-5 flex flex-col gap-4">
          {shelf ? <h1 id="shelf-title" tabIndex={-1} className="text-3xl font-semibold tracking-[-0.03em] outline-none">{shelf}</h1>
            : <h2 id="shelf-title" className="sr-only">Shelves</h2>}
          <nav aria-label="Shelves" className="shelf-tabs -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
            <Tabs value={shelf || 'Popular'} onValueChange={v => go(v === 'Popular' ? '#/' : `#/?${new URLSearchParams({ shelf: v })}`)} variant="pill" sound={false}>
              <TabsList className="w-max">
                {NAMES.map(n => <TabsTrigger key={n} value={n}>{n}</TabsTrigger>)}
              </TabsList>
            </Tabs>
          </nav>
        </div>

        {c === undefined && <CardSkeletons />}
        {c === null && <LiveSearch q={shelfQuery((SHELVES as [string, string][]).find(([n]) => n === shelf)?.[1] || POPULAR[device.os] || 'topic:desktop-app')} byStars level={shelf ? 'h2' : 'h3'} />}
        {c && (
          <>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <p role="status" className="text-sm text-ink-subtle">
                {only ? `${fits.length} of ${apps.length} apps have a file for your ${noun}.` : `${apps.length} apps, ${fits.length} with a file for your ${noun}.`}
              </p>
              <label className="check">
                <input type="checkbox" checked={only} onChange={e => { setOnly(e.target.checked); localStorage.setItem('onlyMine', e.target.checked ? '1' : '0'); }} />
                Only apps with a file for your {noun}
              </label>
            </div>
            {list.length ? <AppGrid items={list} level={shelf ? 'h2' : 'h3'} />
              : <EmptyState title={`Nothing here for your ${noun} yet`} text="Turn off the filter to see every app on this shelf." />}
          </>
        )}
      </section>
    </>
  );
}
