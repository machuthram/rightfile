// RightFile's screens: browse the catalog or search GitHub, open a project, get the file that fits this device.
import { useEffect, useRef } from 'react';
import { Star } from 'lucide-react';
import { SELF } from '@/lib/format';
import { useHash } from '@/state';
import { Header } from '@/components/rf/Header';
import { Home } from '@/screens/Home';
import { Results } from '@/screens/Results';
import { Project } from '@/screens/Project';

export function App() {
  const hash = useHash();
  const lastList = useRef('#/');
  const m = hash.match(/^#\/([\w.-]+)\/([\w.-]+)\/?$/), params = new URLSearchParams(hash.split('?')[1] || '');
  const q = params.get('q')?.trim();
  const full = hash === '#/app' ? SELF : m && `${m[1]}/${m[2]}`;
  if (!full) lastList.current = hash || '#/';

  useEffect(() => {
    if (m && `${m[1]}/${m[2]}`.toLowerCase() === SELF) location.replace('#/app'); // keeps old links working without the username
    scrollTo(0, 0);
    document.querySelector<HTMLElement>('main h1')?.focus({ preventScroll: true });
  }, [hash]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      <a href="#main" className="skip" onClick={e => { e.preventDefault(); (document.querySelector<HTMLElement>('main h1') || document.getElementById('main'))?.focus(); }}>Skip to content</a>
      <Header />
      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-6xl flex-1 px-4 pb-24 outline-none sm:px-6">
        {full ? <Project key={full} full={full} back={lastList.current} /> : q ? <Results key={q} q={q} /> : <Home params={params} />}
      </main>
      <footer className="border-t border-hairline">
        <div className="mx-auto flex max-w-6xl flex-col gap-5 px-4 py-10 text-sm text-ink-subtle sm:px-6">
          <p className="max-w-[60ch]">RightFile only finds apps that other developers publish on GitHub. It doesn’t check them, so install only what you trust.</p>
          <nav aria-label="About RightFile" className="flex flex-wrap gap-x-6 gap-y-2">
            <a className="inline-flex items-center gap-1.5 text-ink hover:text-lavender-text" href="https://github.com/machuthram/rightfile" target="_blank" rel="noopener"><Star className="size-4" />Star RightFile on GitHub</a>
            <a className="hover:text-ink" href="#/app">Get the app</a>
            <a className="hover:text-ink" href="terms.html">Terms of use</a>
            <a className="hover:text-ink" href="privacy.html">Privacy policy</a>
          </nav>
          <p className="text-xs">Not affiliated with GitHub. Collects nothing.</p>
        </div>
      </footer>
    </>
  );
}
