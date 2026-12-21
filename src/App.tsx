// RightFile's screens: browse the catalog or search GitHub, open a project, get the file that fits this device.
import { useEffect, useRef } from 'react';
import { Star } from 'lucide-react';
import { SELF } from '@/lib/format';
import { useHash } from '@/state';
import { Sidebar, TabBar, TopBar, CATEGORIES, type Place } from '@/components/rf/Shell';
import { DeviceDialog, type DeviceDialogHandle } from '@/components/rf/DeviceDialog';
import { Categories, Category, Discover } from '@/screens/Home';
import { Search } from '@/screens/Results';
import { Project } from '@/screens/Project';

export function App() {
  const hash = useHash();
  const lastList = useRef('#/');
  const dialog = useRef<DeviceDialogHandle>(null);
  const [path, query = ''] = (hash || '#/').split('?');
  const params = new URLSearchParams(query);
  const m = path.match(/^#\/([\w.-]+)\/([\w.-]+)\/?$/);
  const full = path === '#/app' ? SELF : m && `${m[1]}/${m[2]}`;
  const q = params.get('q')?.trim() || undefined, shelf = CATEGORIES.includes(params.get('shelf') || '') ? params.get('shelf')! : '';
  const place: Place = full ? '' : path === '#/search' || q ? 'search' : path === '#/categories' ? 'categories' : shelf || 'discover';
  if (!full) lastList.current = hash || '#/';

  useEffect(() => {
    if (m && `${m[1]}/${m[2]}`.toLowerCase() === SELF) location.replace('#/app'); // keeps old links working without the username
    scrollTo(0, 0);
    document.querySelector<HTMLElement>('main h1')?.focus({ preventScroll: true });
  }, [hash]); // eslint-disable-line react-hooks/exhaustive-deps

  const open = () => dialog.current?.open();
  return (
    <>
      <a href="#main" className="skip" onClick={e => { e.preventDefault(); (document.querySelector<HTMLElement>('main h1') || document.getElementById('main'))?.focus(); }}>Skip to content</a>
      <div className="flex min-h-dvh">
        <Sidebar place={place} q={q} openDevice={open} />
        <div className="flex min-w-0 flex-1 flex-col pb-[calc(3.5rem+env(safe-area-inset-bottom))] lg:pb-0">
          <TopBar openDevice={open} />
          <main id="main" tabIndex={-1} className="w-full max-w-[90rem] flex-1 px-4 pb-16 pt-5 outline-none sm:px-6 lg:px-10 lg:pt-9">
            {full ? <Project key={full} full={full} back={lastList.current} />
              : place === 'search' ? <Search key={q} q={q} />
              : place === 'categories' ? <Categories />
              : shelf ? <Category key={shelf} name={shelf} />
              : <Discover />}
          </main>
          <footer className="border-t border-hairline px-4 py-8 text-[13px] text-ink-subtle sm:px-6 lg:px-10">
            <p className="max-w-[64ch]">RightFile only finds apps that other developers publish on GitHub. It doesn’t check them, so install only what you trust. Not affiliated with GitHub. Collects nothing.</p>
            <nav aria-label="About RightFile" className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
              <a className="inline-flex items-center gap-1.5 text-ink hover:text-brand-text" href="https://github.com/machuthram/rightfile" target="_blank" rel="noopener"><Star className="size-3.5" />Star RightFile on GitHub</a>
              <a className="hover:text-ink" href="#/app">Get the app</a>
              <a className="hover:text-ink" href="terms.html">Terms of use</a>
              <a className="hover:text-ink" href="privacy.html">Privacy policy</a>
            </nav>
          </footer>
        </div>
      </div>
      <TabBar place={place} />
      <DeviceDialog ref={dialog} />
    </>
  );
}
