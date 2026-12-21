// Discover (#/), one category (#/?shelf=…) and the list of categories (#/categories).
import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { SHELVES, shelfQuery } from '@/lib/catalog.js';
import { https, pageOf } from '@/lib/format';
import { fitOf, useCatalog, useDevice, type App, type Catalog, type Device } from '@/state';
import { Tabs, TabsList, TabsTrigger } from '@/components/motion/tabs';
import { EmptyState } from '@/components/ui/empty-state';
import { AppList, Get, RailButtons, RowSkeletons, Section, Shelf } from '@/components/rf/AppRow';
import { AppIcon } from '@/components/rf/AppIcon';
import { CATEGORIES, CategoryTile, categoryHref } from '@/components/rf/Shell';
import { LiveSearch } from './Results';

const POPULAR: Record<string, string> = { android: 'topic:android-app', ios: 'topic:ios-app', macos: 'topic:macos-app' }; // without the catalog; others: desktop apps
const rank = (a: App, d: Device) => ({ yes: 2, maybe: 1 } as Record<string, number>)[fitOf(a, d) || ''] || 0;
/** A shelf's apps, the ones for this device first; only those when there are enough of them. */
function forDevice(apps: App[], d: Device) {
  const fits = apps.filter(a => rank(a, d) > 0).sort((a, b) => rank(b, d) - rank(a, d));
  return fits.length >= 3 ? fits : apps;
}
const PageTitle = ({ title, sub }: { title: string; sub?: string }) => (
  <header className="mb-6">
    <h1 tabIndex={-1} className="text-[30px] font-bold leading-tight tracking-[-0.02em] outline-none sm:text-[34px]">{title}</h1>
    {sub && <p className="mt-1 text-[15px] text-ink-subtle">{sub}</p>}
  </header>
);

function Featured({ c }: { c: Catalog }) {
  const { device } = useDevice();
  const rail = useRef<HTMLUListElement>(null);
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const i = c.devices.indexOf(`${device.os}/${device.arch}`);
  const all = c.featured.filter(f => c.apps[f.full] && https(f.shot) && f.files[i] && !hidden.has(f.full));
  if (!all.length) return null;
  const start = Math.floor(Date.now() / 864e5) % all.length; // a different app leads each day
  const list = [...all.slice(start), ...all.slice(0, start)].slice(0, 5); // screenshots are full-size pictures: keep the row light
  const shelfOf = (full: string) => c.shelves.find(([, l]) => l.includes(full))?.[0];
  return (
    <section aria-labelledby="featured-title">
      <div className="mb-3 flex items-center justify-between">
        <h2 id="featured-title" className="text-[20px] font-bold tracking-[-0.01em]">Featured for your device</h2>
        <div className="flex gap-1.5"><RailButtons rail={rail} label="featured apps" /></div>
      </div>
      <ul ref={rail} className="rail -mx-4 scroll-px-4 px-4 sm:-mx-6 sm:scroll-px-6 sm:px-6 lg:mx-0 lg:scroll-px-0 lg:px-0">
        {list.map((f, n) => {
          const app = c.apps[f.full], name = f.full.split('/')[1];
          return (
            <li key={f.full} className="w-[min(86vw,34rem)] shrink-0 lg:w-[calc((100%-1rem)/2)]">
              <article className="relative overflow-hidden rounded-2xl border border-hairline bg-surface-1">
                <img src={f.shot} alt="" decoding="async" loading={n < 2 ? 'eager' : 'lazy'} className="aspect-[16/9] w-full bg-surface-2 object-cover object-top"
                  onError={() => setHidden(h => new Set(h).add(f.full))} />
                <div className="flex items-center gap-3 border-t border-hairline p-4">
                  <AppIcon app={app} size={48} className="size-12" />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs text-ink-subtle">{n === 0 ? 'Today’s pick' : shelfOf(f.full)}</p>
                    <h3 className="truncate text-[15px] font-semibold"><a href={pageOf(f.full)} translate="no" className="outline-none after:absolute after:inset-0 after:rounded-2xl focus-visible:after:outline-2 focus-visible:after:outline-brand">{name}</a></h3>
                    <p className="truncate text-[13px] text-ink-subtle">{app.description}</p>
                  </div>
                  <Get app={app} />
                </div>
              </article>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function Discover() {
  const { device, noun } = useDevice();
  const c = useCatalog();
  useEffect(() => { document.title = 'RightFile: open-source apps, the right download for your device'; }, []);
  const top = useMemo(() => !c ? [] : Object.values(c.apps).filter(a => fitOf(a, device) === 'yes').sort((a, b) => b.stars - a.stars).slice(0, 15), [c, device]);
  return (
    <>
      <PageTitle title="Discover" sub={`Open-source apps from GitHub, with the right file for your ${noun}.`} />
      {c === undefined && <RowSkeletons />}
      {c === null && <LiveSearch q={shelfQuery(POPULAR[device.os] || 'topic:desktop-app')} byStars level="h2" />}
      {c && (
        <div className="flex flex-col gap-8">
          <Featured c={c} />
          <Shelf title={`Top apps for your ${noun}`} apps={top} ranked />
          {c.shelves.map(([n, l]) => <Shelf key={n} title={n} href={categoryHref(n)} apps={forDevice(l.map(f => c.apps[f]).filter(Boolean), device).slice(0, 12)} />)}
        </div>
      )}
    </>
  );
}

export function Category({ name }: { name: string }) {
  const { device, noun } = useDevice();
  const c = useCatalog();
  const [only, setOnly] = useState(() => (localStorage.getItem('onlyMine') ?? (device.os === 'ios' ? '0' : '1')) === '1');
  useEffect(() => { document.title = `${name} apps on RightFile`; }, [name]);
  const apps = useMemo(() => (c?.shelves.find(([n]) => n === name)?.[1] || []).map(f => c!.apps[f]).filter(Boolean), [c, name]);
  const fits = useMemo(() => apps.filter(a => rank(a, device) > 0).sort((a, b) => rank(b, device) - rank(a, device)), [apps, device]);
  const list = only ? fits : apps;
  return (
    <>
      <header className="mb-6 flex items-center gap-4">
        <CategoryTile name={name} className="size-14" />
        <div className="min-w-0">
          <h1 tabIndex={-1} className="text-[30px] font-bold leading-tight tracking-[-0.02em] outline-none sm:text-[34px]">{name}</h1>
          {c && <p role="status" className="text-[15px] text-ink-subtle">{apps.length} apps, {fits.length} for your {noun}</p>}
        </div>
      </header>
      {c === undefined && <RowSkeletons />}
      {c === null && <LiveSearch q={shelfQuery((SHELVES as [string, string][]).find(([n]) => n === name)?.[1] || '')} byStars level="h2" />}
      {c && (
        <>
          <Tabs value={only ? 'mine' : 'all'} variant="pill" sound={false} className="mb-4"
            onValueChange={v => { setOnly(v === 'mine'); localStorage.setItem('onlyMine', v === 'mine' ? '1' : '0'); }}>
            <TabsList aria-label="Which apps to show"><TabsTrigger value="mine">For your {noun}</TabsTrigger><TabsTrigger value="all">All apps</TabsTrigger></TabsList>
          </Tabs>
          {list.length ? <AppList items={list} level="h2" />
            : <EmptyState title={`Nothing here for your ${noun} yet`} text="Switch to All apps to see every app in this category." />}
        </>
      )}
    </>
  );
}

export function Categories() {
  const c = useCatalog();
  useEffect(() => { document.title = 'Categories on RightFile'; }, []);
  return (
    <>
      <PageTitle title="Categories" />
      <Section title="Browse by kind of app" className="border-t-0 pt-0">
        <ul className="grid grid-cols-1 gap-x-8 sm:grid-cols-2 xl:grid-cols-3">
          {CATEGORIES.map(n => {
            const count = c?.shelves.find(([s]) => s === n)?.[1].length;
            return (
              <li key={n}>
                <a href={categoryHref(n)} className="group flex items-center gap-3.5 rounded-lg">
                  <CategoryTile name={n} className="size-11" />
                  <span className="flex min-h-16 flex-1 items-center gap-2 border-b border-hairline">
                    <span className="flex-1"><span className="block text-[15px] font-semibold">{n}</span>{count != null && <span className="block text-[13px] text-ink-subtle">{count} apps</span>}</span>
                    <ChevronRight className="size-4 text-ink-subtle" aria-hidden="true" />
                  </span>
                </a>
              </li>
            );
          })}
        </ul>
      </Section>
    </>
  );
}
