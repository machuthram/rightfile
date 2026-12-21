// One app's page, laid out like a store listing: icon and download, facts, screenshots, what's new, the right file, details.
import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { AlertTriangle, ArrowLeft, Check, Code2, Download, ExternalLink, X } from 'lucide-react';
import { ThinkingOrb } from 'thinking-orbs';
import { check, OS_NAMES } from '@/lib/match.js';
import { gh } from '@/lib/github.js';
import { SITE } from '@/lib/catalog.js';
import { MINE, ago, compact, fullDate, https, pageOf, size } from '@/lib/format';
import { known, useCatalog, useDevice, whenCatalog, type App } from '@/state';
import { AppIcon } from '@/components/rf/AppIcon';
import { RailButtons, Section } from '@/components/rf/AppRow';
import { Decoder } from '@/components/rf/Decoder';
import { Problem } from '@/components/rf/Problem';
import { CopyButton } from '@/components/arc/copy-button/copy-button';
import { cn } from '@/lib/utils';

const DownloadsChart = lazy(() => import('@/components/rf/DownloadsChart'));

type File = { name: string; url: string; size?: number; kind?: string; os?: string; fit?: string; downloads?: number };
type Release = { tag: string; draft?: boolean; prerelease?: boolean; published?: string; url: string; notes?: { text: string; item?: 1; head?: 1 }[]; assets: { downloads?: number }[] };
type Verdict = {
  fit: 'yes' | 'maybe' | 'no'; reasons: string[]; best?: File; others: File[]; files: File[];
  store?: { url: string; label: string }; release?: Release;
};

const VERDICT = { yes: [Check, 'Fits your'], maybe: [AlertTriangle, 'Might work on your'], no: [X, 'Not available for your'] } as const;
const SMARTSCREEN = 'If Windows SmartScreen warns you, choose “More info”, then “Run anyway”, but only for projects you trust.';
const HINT: Record<string, string> = {
  exe: SMARTSCREEN, msi: SMARTSCREEN,
  msix: 'Open it to install it with Windows’ App Installer.',
  dmg: 'Open it and drag the app into Applications. If macOS says it can’t check the app, open System Settings, then Privacy & Security, and choose Open Anyway.',
  pkg: 'Open it to run the installer. If macOS blocks it, open System Settings, then Privacy & Security, and choose Open Anyway.',
  appimage: 'Allow the file to run as a program (right-click it, open Properties, then Permissions), then open it.',
  deb: 'Open it with your software center to install it.',
  rpm: 'Open it with your software center to install it.',
  apk: 'Android asks once to allow installs from your browser. Allow it for this download.',
  archive: 'Unpack it, then open the program inside.',
};
const GROUPS: [string | null, string][] = [...Object.entries(OS_NAMES as Record<string, string>), [null, 'Other files']];
const STORES = /^https:\/\/(github\.com|apps\.apple\.com|play\.google\.com|f-droid\.org|testflight\.apple\.com)\b/;

const External = ({ href, children, className }: { href?: string; children: ReactNode; className?: string }) =>
  <a href={https(href)} target="_blank" rel="noopener" className={cn('inline-flex items-center gap-1 text-brand-text hover:underline', className)}>{children}<ExternalLink className="size-3.5" /></a>;

function FileLink({ f }: { f: File }) {
  return (
    <a href={https(f.url)} rel="noopener" className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm hover:bg-surface-2">
      <Download className="size-4 shrink-0 text-ink-subtle" />
      <span className="min-w-0 flex-1 truncate font-mono text-[13px]" translate="no">{f.name}</span>
      {f.fit === 'maybe' && <span className="text-xs text-ink-subtle">might work</span>}
      <span className="shrink-0 text-xs text-ink-subtle">{f.size ? size(f.size) : ''}</span>
    </a>
  );
}

function Notes({ lines }: { lines: NonNullable<Release['notes']> }) { // release notes as plain text, never HTML
  const out: ReactNode[] = [];
  let ul: ReactNode[] | null = null;
  lines.forEach((l, i) => {
    if (l.item) { if (!ul) out.push(<ul key={i} className="list-disc space-y-1 pl-5">{(ul = [])}</ul>); ul.push(<li key={i}>{l.text}</li>); return; }
    ul = null;
    out.push(l.head ? <h3 key={i} className="pt-2 font-medium text-ink">{l.text}</h3> : <p key={i}>{l.text}</p>);
  });
  return <div className="space-y-2 text-sm leading-relaxed text-ink-muted">{out}</div>;
}

function Badge({ full }: { full: string }) {
  const code = `[![Get it on RightFile](${SITE}badge.svg)](${SITE}${pageOf(full)})`;
  return (
    <details className="group rounded-xl bg-surface-1">
      <summary className="cursor-pointer list-none rounded-xl px-4 py-3 text-sm font-medium marker:hidden hover:bg-surface-2">Is this your project? Add a download badge</summary>
      <div className="flex flex-col gap-3 border-t border-hairline p-4 text-sm text-ink-muted">
        <p>Put this in your README. The badge opens this page, which gives each visitor the file for their own device.</p>
        <img src="badge.svg" alt="Get it on RightFile" width={156} height={44} />
        <pre translate="no" className="overflow-x-auto rounded-lg border border-hairline bg-canvas p-3 font-mono text-xs text-ink"><code>{code}</code></pre>
        <CopyButton value={code} label="Copy" className="self-start" />
      </div>
    </details>
  );
}

/** The orb only shows when checking takes a moment: a flash of it reads as a glitch. */
function Checking() {
  const [slow, setSlow] = useState(false);
  useEffect(() => { const t = setTimeout(() => setSlow(true), 600); return () => clearTimeout(t); }, []);
  return (
    <div role="status" className="flex min-h-[50vh] flex-col items-center justify-center gap-4 text-sm text-ink-subtle">
      {slow && <ThinkingOrb state="searching" size={64} />}
      <span className={slow ? '' : 'sr-only'}>Checking the downloads for your device…</span>
    </div>
  );
}

const KIND: Record<string, string> = { exe: 'Installer', msi: 'Installer', msix: 'App package', pkg: 'Installer', dmg: 'Disk image', appimage: 'AppImage',
  deb: 'Debian package', rpm: 'RPM package', apk: 'Android app', archive: 'Archive' };

function Stat({ label, value, note }: { label: string; value: ReactNode; note?: ReactNode }) {
  return (
    <div className="flex min-w-[7.5rem] shrink-0 flex-col items-center gap-0.5 px-4 text-center [&+&]:border-l [&+&]:border-hairline">
      <dt className="text-[11px] font-medium text-ink-subtle">{label}</dt>
      <dd className="max-w-[9rem] truncate text-[17px] font-bold leading-6" translate="no">{value}</dd>
      {note && <dd className="max-w-[9rem] truncate text-[11px] text-ink-subtle">{note}</dd>}
    </div>
  );
}

/** Release notes cut to a few lines, with "More" when they run long. */
function WhatsNew({ release }: { release: Release }) {
  const [open, setOpen] = useState(false);
  const long = release.notes!.length > 8;
  return (
    <>
      <p className="mb-2 flex justify-between gap-4 text-sm text-ink-subtle">
        <span translate="no">Version {release.tag.replace(/^v(?=\d)/, '')}</span>
        {release.published && <time dateTime={release.published} title={fullDate(release.published)}>{ago(release.published)}</time>}
      </p>
      <div className={cn('relative', long && !open && 'max-h-44 overflow-hidden [mask-image:linear-gradient(to_bottom,black_60%,transparent)]')}>
        <Notes lines={release.notes!} />
      </div>
      {long && <button type="button" className="mt-1 text-sm font-medium text-brand-text hover:underline" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Less' : 'More'}</button>}
    </>
  );
}

export function Project({ full, back }: { full: string; back: string }) {
  const { device, noun } = useDevice();
  const cat = useCatalog();
  const [data, setData] = useState<{ meta: App; releases: Release[] } | Error | null>(null);
  const [shots, setShots] = useState<{ src: string; alt: string }[]>([]);
  const [attempt, setAttempt] = useState(0);
  const rail = useRef<HTMLUListElement>(null);

  useEffect(() => {
    let live = true;
    setData(null); setShots([]);
    const rels = gh(`repos/${full}/releases?per_page=10`);
    rels.catch(() => {}); // handled below, after the catalog says whether the project is known
    whenCatalog().then(async () => {
      try {
        const [meta, releases] = await Promise.all([known.get(full.toLowerCase()) || gh(`repos/${full}`), rels]);
        if (!live) return;
        known.set(full.toLowerCase(), meta);
        setData({ meta, releases });
        document.title = `${meta.full.split('/')[1]} on RightFile`;
        // Screenshots from the README, as GitHub shows them. Kept 4 minutes: GitHub's links to uploaded pictures expire after about 5.
        gh(`repos/${meta.full}/readme`, 4 * 60e3, 'application/vnd.github.html+json').then((l: typeof shots) => live && setShots(l)).catch(() => {});
      } catch (e) { if (live) setData(e as Error); }
    });
    return () => { live = false; };
  }, [full, attempt]);

  useEffect(() => { if (data && !(data instanceof Error)) document.querySelector<HTMLElement>('main h1')?.focus({ preventScroll: true }); }, [data]);

  const BackLink = <a href={back} className="inline-flex items-center gap-1 self-start rounded-md text-[15px] text-brand-text hover:underline"><ArrowLeft className="size-4" />Back</a>;
  if (!data) return <div className="flex flex-col">{BackLink}<Checking /></div>;
  if (data instanceof Error) return <div className="flex flex-col gap-6">{BackLink}<Problem error={data} retry={() => setAttempt(n => n + 1)} /></div>;

  const { meta, releases } = data;
  const listed = cat?.apps[meta.full], shelf = cat?.shelves.find(([, l]) => l.includes(meta.full))?.[0];
  const r = check(releases, device, { homepage: meta.homepage }) as unknown as Verdict; // match.js is plain JS
  const [owner, name] = meta.full.split('/'), repo = `https://github.com/${meta.full}`, mine = MINE.test(meta.full);
  const site = https(meta.homepage) && !STORES.test(meta.homepage!) ? meta.homepage : undefined;
  const [Mark, words] = VERDICT[r.fit];
  const history = releases.filter(x => !x.draft).slice(0, 10).reverse()
    .map(x => ({ version: x.tag, downloads: x.assets.reduce((s, a) => s + (a.downloads || 0), 0) }));
  const showChart = history.filter(x => x.downloads > 0).length >= 3;
  const systems = [...new Set(r.files.map(f => (OS_NAMES as Record<string, string>)[f.os!]).filter(Boolean))];
  const info: [string, ReactNode][] = [
    ['Developer', mine ? 'The RightFile contributors' : <span translate="no">{owner}</span>],
    ...(shelf ? [['Category', shelf] as [string, ReactNode]] : []),
    ...(r.best?.size ? [['Size', `${size(r.best.size)}, ${KIND[r.best.kind!] || 'file'}`] as [string, ReactNode]] : []),
    ...(r.release ? [['Version', <span translate="no">{r.release.tag}</span>] as [string, ReactNode]] : []),
    ...(r.release?.published ? [['Released', fullDate(r.release.published)] as [string, ReactNode]] : []),
    ...(systems.length ? [['Runs on', systems.join(', ')] as [string, ReactNode]] : []),
    ...(meta.license && meta.license !== 'NOASSERTION' ? [['Licence', meta.license] as [string, ReactNode]] : []),
    ...(meta.language ? [['Language', meta.language] as [string, ReactNode]] : []),
    ...(meta.pushed ? [['Last change', ago(meta.pushed)] as [string, ReactNode]] : []),
    ['Source code', <External href={repo}>GitHub</External>],
    ...(site ? [['Website', <External href={site}>{new URL(site).hostname.replace(/^www\./, '')}</External>] as [string, ReactNode]] : []),
  ];

  return (
    <article className="mx-auto flex max-w-[64rem] flex-col">
      {BackLink}
      <header className="mt-5 flex gap-4 sm:gap-6">
        <AppIcon app={{ ...meta, icon: listed?.icon ?? meta.icon, org: meta.org ?? listed?.org }} size={128} className="size-24 sm:size-32" />
        <div className="flex min-w-0 flex-1 flex-col">
          <h1 tabIndex={-1} translate="no" className="break-words text-[26px] font-bold leading-tight tracking-[-0.02em] outline-none sm:text-[32px]">{name}</h1>
          {meta.description && <p className="mt-0.5 line-clamp-2 text-[15px] leading-snug text-ink-subtle">{meta.description}</p>}
          {!mine && <a href={`https://github.com/${owner}`} target="_blank" rel="noopener" translate="no" className="mt-1 self-start text-sm text-brand-text hover:underline">{owner}</a>}
          <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-2 pt-4">
            {r.best ? (
              <a className="btn-primary h-9 px-5" href={https(r.best.url)} rel="noopener"><Download className="size-4" />Download</a>
            ) : r.store ? (
              <a className="btn-primary h-9 px-5" href={https(r.store.url)} target="_blank" rel="noopener">{r.store.label}<ExternalLink className="size-4" /></a>
            ) : null}
            {r.best && r.store && <a className="btn-secondary h-9" href={https(r.store.url)} target="_blank" rel="noopener">{r.store.label}<ExternalLink className="size-4" /></a>}
            <a className="btn-secondary hidden h-9 sm:inline-flex" href={repo} target="_blank" rel="noopener"><Code2 className="size-4" />Source code</a>
            {r.best?.size! > 0 && <span className="text-[13px] text-ink-subtle">{size(r.best!.size!)}</span>}
          </div>
        </div>
      </header>
      <p className={cn('mt-4 flex items-center gap-2 text-sm font-semibold', r.fit === 'yes' ? 'text-match' : r.fit === 'maybe' ? 'text-ink' : 'text-ink-subtle')}>
        <Mark className="size-4" strokeWidth={2.5} aria-hidden="true" />{words} {noun}
      </p>

      <dl aria-label="At a glance" className="rail mt-5 justify-between gap-0 border-y border-hairline py-3">
        <Stat label="Stars" value={compact(meta.stars)} note="on GitHub" />
        {r.release && <Stat label="Version" value={r.release.tag.replace(/^v(?=\d)/, '')} note={r.release.published && ago(r.release.published)} />}
        {r.best?.size! > 0 && <Stat label="Size" value={size(r.best!.size!)} note={KIND[r.best!.kind!]} />}
        {r.best?.downloads! > 0 && <Stat label="Downloads" value={compact(r.best!.downloads!)} note="of this file" />}
        {meta.license && meta.license !== 'NOASSERTION' && <Stat label="Licence" value={meta.license} note="open source" />}
        {meta.language && <Stat label="Language" value={meta.language} note="built with" />}
        {meta.archived && <Stat label="Status" value="Archived" note="no longer updated" />}
      </dl>

      <div className="mt-8 flex flex-col gap-8 [&>section:first-child]:border-t-0 [&>section:first-child]:pt-0">
        {shots.length > 0 && (
          <Section title="Screenshots" id="shots-title" side={shots.length > 2 && <RailButtons rail={rail} label="screenshots" />}>
            <ul ref={rail} className="rail -mx-4 scroll-px-4 px-4 sm:-mx-6 sm:scroll-px-6 sm:px-6 lg:mx-0 lg:scroll-px-0 lg:px-0">
              {shots.map((s, i) => (
                <li key={s.src} className="shrink-0">
                  <a href={s.src} target="_blank" rel="noopener" className="block overflow-hidden rounded-xl border border-hairline bg-surface-1">
                    <img src={s.src} loading="lazy" decoding="async" className="h-64 w-auto max-w-[86vw] object-contain sm:h-96"
                      alt={s.alt && !/^(image|img|screenshot|screen ?shot|preview|demo|\d+)$/i.test(s.alt.trim()) ? s.alt : `Screenshot ${i + 1} of ${name}`}
                      onError={e => e.currentTarget.closest('li')?.remove()} />
                  </a>
                </li>
              ))}
            </ul>
          </Section>
        )}
        {r.release?.notes?.length! > 0 && (
          <Section title="What’s new" id="news-title" side={<External href={`${repo}/releases`} className="text-[15px]">Version history</External>}>
            <WhatsNew release={r.release!} />
          </Section>
        )}
        <Section title={r.best ? `The file for your ${noun}` : `Files for your ${noun}`} id="file-title">
          <div className="flex flex-col gap-4">
            {r.reasons.map((x, i) => <p key={i} className="max-w-[70ch] text-[15px] leading-relaxed text-ink-muted">{x}</p>)}
            {r.best && <div className="rounded-xl bg-surface-1 p-4 sm:p-5"><Decoder name={r.best.name} /></div>}
            {r.best && HINT[r.best.kind!] && <p className="max-w-[70ch] text-[13px] leading-relaxed text-ink-subtle">{HINT[r.best.kind!]}</p>}
            {r.others.length > 0 && <div><h3 className="mb-1 text-sm font-semibold">Other files for your {noun}</h3><div className="-mx-3">{r.others.map(f => <FileLink key={f.url} f={f} />)}</div></div>}
          </div>
        </Section>
        {showChart && (
          <Section title="Downloads per version" id="chart-title">
            <Suspense fallback={<div className="h-56 rounded-xl bg-surface-1" />}><DownloadsChart data={history} /></Suspense>
          </Section>
        )}
        <Section title="Information" id="info-title">
          <dl className="grid grid-cols-1 gap-x-10 sm:grid-cols-2">
            {info.map(([k, v]) => (
              <div key={k} className="flex justify-between gap-6 border-b border-hairline py-3 text-[15px]">
                <dt className="shrink-0 text-ink-subtle">{k}</dt><dd className="min-w-0 truncate text-right">{v}</dd>
              </div>
            ))}
          </dl>
          {meta.topics?.length! > 0 && (
            <ul aria-label="Topics" translate="no" className="mt-4 flex flex-wrap gap-1.5">
              {meta.topics!.map(t => <li key={t}><a href={`#/search?${new URLSearchParams({ q: `topic:${t}` })}`} className="block rounded-full bg-surface-2 px-3 py-1 text-[13px] text-ink-muted hover:bg-surface-3 hover:text-ink">{t}</a></li>)}
            </ul>
          )}
        </Section>
        {r.files.length > 0 && (
          <details className="rounded-xl bg-surface-1">
            <summary className="cursor-pointer list-none rounded-xl px-4 py-3 text-sm font-medium marker:hidden hover:bg-surface-2">All files in {r.release?.tag || 'this release'} ({r.files.length})</summary>
            <div className="flex flex-col gap-4 border-t border-hairline p-2 pb-3">
              {GROUPS.map(([os, label]) => {
                const fs = r.files.filter(f => ((f.os! in (OS_NAMES as object)) ? f.os : null) === os);
                return fs.length > 0 && <div key={label}><h3 className="px-3 pb-1 pt-2 text-xs font-medium text-ink-subtle">{label}</h3>{fs.map(f => <FileLink key={f.url} f={f} />)}</div>;
              })}
            </div>
          </details>
        )}
        <Badge full={meta.full} />
      </div>
    </article>
  );
}
