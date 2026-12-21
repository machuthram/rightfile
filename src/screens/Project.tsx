// One project: the verdict, the download and what it is.
import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import { AlertTriangle, ArrowLeft, Check, Clock, Code2, Download, ExternalLink, GitFork, Scale, Star, X } from 'lucide-react';
import { ThinkingOrb } from 'thinking-orbs';
import { check, OS_NAMES } from '@/lib/match.js';
import { gh } from '@/lib/github.js';
import { SITE } from '@/lib/catalog.js';
import { MINE, ago, avatar, fullDate, https, pageOf, size, noPhoto } from '@/lib/format';
import { known, useDevice, whenCatalog, type App } from '@/state';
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
  <a href={https(href)} target="_blank" rel="noopener" className={cn('inline-flex items-center gap-1 text-lavender-text hover:underline', className)}>{children}<ExternalLink className="size-3.5" /></a>;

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
    <details className="group rounded-xl border border-hairline bg-surface-1">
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

function Section({ title, id, children }: { title: string; id: string; children: ReactNode }) {
  return <section aria-labelledby={id} className="flex flex-col gap-4"><h2 id={id} className="text-lg font-semibold tracking-[-0.02em]">{title}</h2>{children}</section>;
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

export function Project({ full, back }: { full: string; back: string }) {
  const { device, noun } = useDevice();
  const [data, setData] = useState<{ meta: App; releases: Release[] } | Error | null>(null);
  const [shots, setShots] = useState<{ src: string; alt: string }[]>([]);
  const [attempt, setAttempt] = useState(0);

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

  const BackLink = <a href={back} className="inline-flex items-center gap-1 rounded-md text-sm text-ink-subtle hover:text-ink"><ArrowLeft className="size-4" />Back</a>;
  if (!data) return <div className="pt-6">{BackLink}<Checking /></div>;
  if (data instanceof Error) return <div className="flex flex-col gap-6 pt-6">{BackLink}<Problem error={data} retry={() => setAttempt(n => n + 1)} /></div>;

  const { meta, releases } = data;
  const r = check(releases, device, { homepage: meta.homepage }) as unknown as Verdict; // match.js is plain JS
  const [owner, name] = meta.full.split('/'), repo = `https://github.com/${meta.full}`;
  const site = https(meta.homepage) && !STORES.test(meta.homepage!) ? meta.homepage : undefined;
  const [Mark, words] = VERDICT[r.fit];
  const history = releases.filter(x => !x.draft).slice(0, 10).reverse()
    .map(x => ({ version: x.tag, downloads: x.assets.reduce((s, a) => s + (a.downloads || 0), 0) }));
  const showChart = history.filter(x => x.downloads > 0).length >= 3;

  return (
    <div className="flex flex-col gap-8 pt-6">
      {BackLink}
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-12">
        <header className="flex flex-col gap-5 sm:flex-row">
          <img className="size-16 shrink-0 rounded-[14px] bg-surface-3" src={avatar(meta.avatar, 64) || 'icons/icon.svg'} onError={noPhoto} alt="" width={64} height={64} />
          <div className="flex min-w-0 flex-col gap-3">
            <div>
              <h1 tabIndex={-1} translate="no" className="break-words text-[clamp(2rem,4.5vw,2.75rem)] font-semibold leading-[1.08] tracking-[-0.035em] outline-none">{name}</h1>
              {!MINE.test(meta.full) && <p className="mt-1 text-ink-subtle" translate="no">by {owner}</p>}
            </div>
            {meta.description && <p className="max-w-[60ch] text-[17px] leading-relaxed text-ink-muted">{meta.description}</p>}
            <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-ink-subtle">
              <li className="flex items-center gap-1.5"><Star className="size-4" />{meta.stars.toLocaleString('en')} stars</li>
              {meta.forks != null && <li className="flex items-center gap-1.5"><GitFork className="size-4" />{meta.forks.toLocaleString('en')} forks</li>}
              {meta.license && meta.license !== 'NOASSERTION' && <li className="flex items-center gap-1.5"><Scale className="size-4" />{meta.license} license</li>}
              {meta.language && <li className="flex items-center gap-1.5"><Code2 className="size-4" />{meta.language}</li>}
              {meta.pushed && <li className="flex items-center gap-1.5"><Clock className="size-4" />Updated {ago(meta.pushed)}</li>}
              {meta.archived && <li className="flex items-center gap-1.5 text-ink-muted"><AlertTriangle className="size-4" />No longer maintained</li>}
            </ul>
            <p className="flex flex-wrap gap-4 text-sm"><External href={repo}>Source code</External>{site && <External href={site}>Website</External>}</p>
          </div>
        </header>

        <aside aria-labelledby="verdict" className="flex flex-col gap-4 self-start rounded-2xl border border-hairline bg-surface-1 p-5 shadow-[inset_0_1px_0_rgb(255_255_255/0.04)] lg:sticky lg:top-20 lg:row-span-2">
          <h2 id="verdict" className={cn('flex items-center gap-2 text-base font-semibold', r.fit === 'yes' ? 'text-match' : r.fit === 'maybe' ? 'text-ink' : 'text-ink-muted')}>
            <Mark className="size-5" strokeWidth={2.25} />{words} {noun}
          </h2>
          {r.reasons.map((x, i) => <p key={i} className="text-sm leading-relaxed text-ink-muted">{x}</p>)}
          {r.best && (
            <>
              <a className="btn-primary h-11 justify-center text-[15px]" href={https(r.best.url)} rel="noopener">
                <Download className="size-4" />Download {name}{r.best.size! > 0 && <span className="font-normal opacity-75">{size(r.best.size!)}</span>}
              </a>
              <div className="rounded-xl border border-hairline bg-canvas/60 p-4"><Decoder name={r.best.name} /></div>
              {HINT[r.best.kind!] && <p className="text-[13px] leading-relaxed text-ink-subtle">{HINT[r.best.kind!]}</p>}
            </>
          )}
          {r.store && <a className={cn(r.best ? 'btn-secondary' : 'btn-primary', 'justify-center')} href={https(r.store.url)} target="_blank" rel="noopener">{r.store.label}<ExternalLink className="size-4" /></a>}
          {r.release && (
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 border-t border-hairline pt-4 text-sm">
              <dt className="text-ink-subtle">Version</dt><dd translate="no" className="font-mono text-[13px]">{r.release.tag}</dd>
              {r.release.published && <><dt className="text-ink-subtle">Released</dt><dd><time dateTime={r.release.published} title={fullDate(r.release.published)}>{ago(r.release.published)}</time></dd></>}
              {r.best?.downloads! > 0 && <><dt className="text-ink-subtle">Downloads</dt><dd>{r.best!.downloads!.toLocaleString('en')}</dd></>}
            </dl>
          )}
          <External href={`${repo}/releases`} className="text-sm">All releases on GitHub</External>
        </aside>

        <div className="flex min-w-0 flex-col gap-10">
          {meta.topics?.length! > 0 && (
            <ul aria-label="Topics" translate="no" className="flex flex-wrap gap-1.5">
              {meta.topics!.map(t => <li key={t}><a href={`#/?${new URLSearchParams({ q: `topic:${t}` })}`} className="block rounded-full border border-hairline px-2.5 py-1 text-xs text-ink-muted hover:border-hairline-strong hover:text-ink">{t}</a></li>)}
            </ul>
          )}
          {shots.length > 0 && (
            <Section title="Screenshots" id="shots-title">
              <ul className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
                {shots.map((s, i) => (
                  <li key={s.src} className="shrink-0 snap-start">
                    <a href={s.src} target="_blank" rel="noopener" className="block overflow-hidden rounded-xl border border-hairline bg-surface-2">
                      <img src={s.src} loading="lazy" decoding="async" className="h-56 w-auto max-w-[80vw] object-contain"
                        alt={s.alt && !/^(image|img|screenshot|screen ?shot|preview|demo|\d+)$/i.test(s.alt.trim()) ? s.alt : `Screenshot ${i + 1} of ${name}`}
                        onError={e => e.currentTarget.closest('li')?.remove()} />
                    </a>
                  </li>
                ))}
              </ul>
            </Section>
          )}
          {r.release?.notes?.length! > 0 && (
            <Section title={`What’s new in ${r.release!.tag}`} id="news-title">
              <Notes lines={r.release!.notes!} />
              <External href={r.release!.url} className="text-sm">Full release notes</External>
            </Section>
          )}
          {showChart && (
            <Section title="Downloads per version" id="chart-title">
              <Suspense fallback={<div className="h-56 rounded-xl border border-hairline bg-surface-1" />}><DownloadsChart data={history} /></Suspense>
            </Section>
          )}
          {r.others.length > 0 && <Section title={`Other files for your ${noun}`} id="others-title"><div className="-mx-3">{r.others.map(f => <FileLink key={f.url} f={f} />)}</div></Section>}
          {r.files.length > 0 && (
            <details className="rounded-xl border border-hairline bg-surface-1">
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
      </div>
    </div>
  );
}
