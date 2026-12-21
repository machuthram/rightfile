// Small formatting and privacy helpers shared by the screens (moved from the old app.js).

export const https = (u?: string | null) => (/^https:\/\//i.test(u || '') ? u! : undefined);

export const size = (b: number) =>
  b >= 1e9 ? `${(b / 1e9).toFixed(1)} GB` : b >= 1e6 ? `${Math.round(b / 1e6)} MB` : `${Math.max(1, Math.round(b / 1e3))} KB`;

// RightFile's owner asked not to show their GitHub photo or username anywhere: the app icon stands in for the photo,
// their projects show no owner line, and RightFile's own page is #/app.
const ME = /\/u\/71177656\?/;
export const MINE = /^machuthram\//i;
export const SELF = 'machuthram/rightfile';
export const pageOf = (full: string) => `#/${full.toLowerCase() === SELF ? 'app' : full}`;
export const avatar = (u: string | undefined, px: number) =>
  ME.test(u || '') ? 'icons/icon.svg' : https(u) && `${u}${u!.includes('?') ? '&' : '?'}s=${px * 2}`;

export const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format;
const relative = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
export const ago = (s: string) => {
  const d = (new Date(s).getTime() - Date.now()) / 864e5; // days, negative = past
  return d > -1 ? 'today' : d > -30 ? relative.format(Math.round(d), 'day')
    : d > -365 ? relative.format(Math.round(d / 30.4), 'month') : relative.format(Math.round(d / 365.25), 'year');
};
export const fullDate = (s: string) => new Date(s).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
const lists = new Intl.ListFormat('en', { type: 'conjunction' });
export const and = (xs: string[]) => lists.format(xs);
/** A profile picture that fails to load shows the app icon instead of a broken-image mark. */
export const noPhoto = (e: { currentTarget: HTMLImageElement }) => { if (!e.currentTarget.src.endsWith('icons/icon.svg')) e.currentTarget.src = 'icons/icon.svg'; };
