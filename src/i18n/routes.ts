import type { Lang } from './ui';

/** Route segments. Croatian lives at the root; the English interface under /en/ (articles stay Croatian). */
export const routes = {
  home: { hr: '/', en: '/en/' },
  news: { hr: '/novosti/', en: '/en/news/' },
  search: { hr: '/novosti/pretraga/', en: '/en/news/search/' },
  members: { hr: '/clanovi/', en: '/en/members/' },
  gallery: { hr: '/galerija/', en: '/en/gallery/' },
  school: { hr: '/skola-saha/', en: '/en/chess-school/' },
  schedule: { hr: '/raspored/', en: '/en/schedule/' },
  homework: { hr: '/skola-saha/zadaca/', en: '/en/chess-school/homework/' },
  contact: { hr: '/kontakt/', en: '/en/contact/' },
} as const;

/** Older homework (archive) */
export const oldHomeworkPath = (lang: Lang) => (lang === 'en' ? '/en/chess-school/homework/older/' : '/skola-saha/zadaca/stare/');

export type RouteKey = keyof typeof routes;

const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');

/** Prefix a root-relative path with the configured base path (GitHub Pages project sites). */
export function withBase(path: string): string {
  if (/^(https?:|mailto:|tel:|#|\/\/)/.test(path)) return path;
  const p = path.startsWith('/') ? path : `/${path}`;
  return `${BASE}${p}`;
}

/** Remove the base path again, e.g. to compare against Astro.url.pathname. */
export function stripBase(pathname: string): string {
  if (BASE && pathname.startsWith(BASE)) return pathname.slice(BASE.length) || '/';
  return pathname;
}

export const r = (key: RouteKey, lang: Lang) => routes[key][lang];

// Articles, categories and tags exist in Croatian only, so these always point to the Croatian pages.
export const newsPostPath = (_lang: Lang, slug: string) => `${routes.news.hr}${slug}/`;
export const newsPagePath = (lang: Lang, page: number) =>
  page <= 1 ? routes.news[lang] : `${routes.news[lang]}${lang === 'en' ? 'page' : 'stranica'}/${page}/`;
export const categoryPath = (_lang: Lang, cat: string, page = 1) =>
  `${routes.news.hr}kategorija/${cat}/${page > 1 ? `${page}/` : ''}`;
export const tagPath = (_lang: Lang, tag: string, page = 1) =>
  `${routes.news.hr}oznaka/${tag}/${page > 1 ? `${page}/` : ''}`;
export const albumPath = (lang: Lang, album: string) => `${routes.gallery[lang]}${album}/`;
export const rssPath = (_lang: Lang) => '/rss.xml';
export const searchIndexPath = (_lang: Lang) => '/search-index.json';

/**
 * The same page in the other language (for the HR/EN switch and hreflang).
 * Pages that exist only in Croatian (articles, categories, tags) map to the English news page.
 */
export function alternatePath(pathname: string, to: Lang): string {
  const from: Lang = pathname === '/en' || pathname.startsWith('/en/') ? 'en' : 'hr';
  if (from === to) return pathname;
  const keys = Object.keys(routes) as RouteKey[];
  // exact matches first (longest path wins, e.g. homework before school)
  for (const k of keys.sort((a, b) => routes[b][from].length - routes[a][from].length)) {
    if (pathname === routes[k][from]) return routes[k][to];
  }
  if (pathname === oldHomeworkPath(from)) return oldHomeworkPath(to);
  if (pathname.startsWith(routes.gallery[from])) return routes.gallery[to] + pathname.slice(routes.gallery[from].length);
  const pageRe = from === 'en' ? /^\/en\/news\/page\/(\d+)\/$/ : /^\/novosti\/stranica\/(\d+)\/$/;
  const m = pathname.match(pageRe);
  if (m) return newsPagePath(to, Number(m[1]));
  if (pathname.startsWith(routes.news.hr)) return to === 'en' ? routes.news.en : pathname;
  return routes.home[to];
}

/** Whether a page has a counterpart in the other language (Croatian-only: articles, categories, tags). */
export function hasAlternate(pathname: string): boolean {
  if (pathname.startsWith('/en/') || pathname === '/en') return true;
  if (!pathname.startsWith(routes.news.hr)) return true;
  return pathname === routes.news.hr || pathname === routes.search.hr || /^\/novosti\/stranica\/\d+\/$/.test(pathname);
}
