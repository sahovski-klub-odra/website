/**
 * Live article preview for the CMS (right-hand pane while editing a news article).
 *
 * - The text goes through the website's own Markdown plugins (markdown.ts), so tables, chess games,
 *   galleries, captions and the team/round badges are the real thing.
 * - The page frame (header, featured photo card, author box, tags) uses the same HTML classes as
 *   src/components/ArticleView, and the preview frame loads the website's own stylesheet.
 * - "Računalo / Mobitel" switches the preview width; "Cijela stranica" opens the article inside the real
 *   site layout (menu and footer) in a new tab. Nothing is published – the preview lives only in the
 *   editor's browser, so unpublished drafts are never visible to visitors.
 */
import { renderMarkdown } from './markdown';
import { GameViewer } from '../../scripts/pgn-viewer';
import { slugify } from './seo';
import type { MiniReact } from './react-types';

type AnyMap = { toJS?: () => unknown; getIn?: (p: string[]) => unknown };
type GetAsset = (path: string) => unknown;
interface PreviewProps {
  entry: AnyMap;
  getAsset: GetAsset;
  document?: Document;
  window?: Window;
}

const SITE = () => new URL('../', location.href.split('#')[0]).href; // admin lives at <site>/admin/
const BASE = () => new URL(SITE()).pathname;
const esc = (s: unknown) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);

const ICON = {
  cal: '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>',
  clock: '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>',
  pen: '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21.17 6.81a2.83 2.83 0 0 0-4-4L3.84 16.17a2 2 0 0 0-.5.83l-1.32 4.35a.5.5 0 0 0 .62.62l4.35-1.32a2 2 0 0 0 .83-.5z"/><path d="m15 5 4 4"/></svg>',
  tag: '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12.59 2.59A2 2 0 0 0 11.17 2H4a2 2 0 0 0-2 2v7.17a2 2 0 0 0 .59 1.42l8.7 8.7a2.43 2.43 0 0 0 3.42 0l6.58-6.58a2.43 2.43 0 0 0 0-3.42z"/><circle cx="7.5" cy="7.5" r=".5" fill="currentColor"/></svg>',
};

function formatDate(v: unknown): string {
  const d = v ? new Date(String(v)) : new Date();
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('hr-HR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Zagreb' }).format(d);
}
const readingTime = (body = '') => Math.max(1, Math.round(body.replace(/!\[[^\]]*\]\([^)]*\)/g, '').split(/\s+/).filter(Boolean).length / 200));

const isUrl = (u: string) => /^(blob:|https?:|data:)/.test(u);
/** synchronous version: the asset object (or string) → URL if it is already available */
function pickUrl(a: unknown, path: string): string {
  if (!a || typeof (a as Promise<unknown>).then === 'function') return path.startsWith('/') ? new URL(path.replace(/^\//, ''), SITE()).href : path;
  const o = a as { url?: string; blobURL?: string };
  const c = typeof a === 'string' ? [a] : [String(a), o.blobURL ?? '', o.url ?? ''];
  return c.find(isUrl) || path;
}

/** the <article> HTML of the published page, built from the entry data */
export function articleHtml(data: Record<string, unknown>, bodyHtml: string, badges: string[], featuredUrl: string): string {
  const cats = (Array.isArray(data.categories) ? data.categories : []).filter(Boolean) as string[];
  const tags = (Array.isArray(data.tags) ? data.tags : []).filter(Boolean) as string[];
  const cat = cats[0];
  const catHref = (c: string) => `${BASE()}novosti/kategorija/${slugify(c)}/`;
  const title = esc(data.title || 'Naslov članka');
  const alt = esc(data.imageAlt || data.title || '');
  const crumbs = `<nav aria-label="Breadcrumb" class="text-sm text-white/60"><ol class="flex flex-wrap items-center gap-1.5"><li><a href="${BASE()}" class="hover:text-gold">Početna</a></li><li aria-hidden="true">/</li><li><a href="${BASE()}novosti/" class="hover:text-gold">Novosti</a></li>${cat ? `<li aria-hidden="true">/</li><li><a href="${catHref(cat)}" class="hover:text-gold">${esc(cat)}</a></li>` : ''}</ol></nav>`;
  const badgeHtml = badges.length ? `<ul class="article-badges mt-4 flex flex-wrap gap-2" aria-label="Ekipa i kolo">${badges.map((b) => `<li class="article-badge">${esc(b)}</li>`).join('')}</ul>` : '';
  const meta = `<div class="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-white/70"><span class="inline-flex items-center gap-2">${ICON.cal}<time>${esc(formatDate(data.pubDate))}</time></span><span class="inline-flex items-center gap-2">${ICON.clock}${readingTime(String(data.body ?? ''))} min čitanja</span>${cats.map((c) => `<a href="${catHref(c)}" class="rounded-full border border-white/25 px-3 py-0.5 hover:border-gold hover:text-gold">${esc(c)}</a>`).join('')}</div>`;
  const header = `<header class="chess-texture bg-ink text-white${featuredUrl ? ' article-hero--photo' : ''}"><div class="container-site max-w-4xl py-10 sm:py-14">${crumbs}<h1 class="mt-5 font-display text-3xl font-bold leading-tight tracking-tight sm:text-5xl">${title}</h1>${badgeHtml}${meta}</div></header>`;
  const caption = data.imageCaption ? `<figcaption class="featured-photo__caption">${esc(data.imageCaption)}</figcaption>` : '';
  const featured = featuredUrl
    ? `<div class="featured-photo-wrap container-site max-w-5xl"><figure class="featured-photo"><span class="featured-photo__link group"><img src="${esc(featuredUrl)}" alt="${alt}" class="featured-photo__img"></span>${caption}</figure></div>`
    : '';
  const author = data.author
    ? `<aside class="article-author mt-10 flex items-center gap-4 rounded-xl bg-ink px-5 py-4 text-white shadow-card" aria-label="Članak napisao"><span class="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-gold/15 text-gold ring-1 ring-gold/40">${ICON.pen}</span><p class="leading-tight"><span class="block text-xs font-semibold uppercase tracking-[0.14em] text-gold">Članak napisao:</span><span class="mt-1 block font-display text-xl font-bold">${esc(data.author)}</span></p></aside>`
    : '';
  const tagHtml = tags.length
    ? `<div class="mt-10 flex flex-wrap items-center gap-2 border-t border-ink/10 pt-6"><span class="mr-1 inline-flex items-center gap-1.5 text-sm font-semibold">${ICON.tag} Oznake:</span>${tags.map((t) => `<a href="${BASE()}novosti/oznaka/${slugify(t)}/" class="rounded-full bg-white px-3 py-1 text-sm ring-1 ring-ink/10 hover:ring-gold">#${esc(t)}</a>`).join('')}</div>`
    : '';
  const body = `<div class="article-stage"><div class="container-site max-w-3xl py-10 sm:py-14"><div class="prose prose-lg prose-odra max-w-none">${bodyHtml}</div>${author}${tagHtml}</div></div>`;
  return `${header}${featured}${body}`;
}

/** stylesheet URLs of the live website (read once from the home page; same origin as /admin/) */
let cssPromise: Promise<string[]> | undefined;
export function siteStylesheets(): Promise<string[]> {
  cssPromise ??= fetch(SITE(), { cache: 'no-cache' })
    .then((r) => r.text())
    .then((html) => [...html.matchAll(/<link[^>]+rel="stylesheet"[^>]*href="([^"]+)"/g)].map((m) => new URL(m[1], SITE()).href))
    .catch(() => []);
  return cssPromise;
}

/** extra rules for the preview frame only */
export const PREVIEW_CSS = `
html{scroll-behavior:auto}
body{margin:0}
.odra-pv-bar{position:sticky;top:0;z-index:50;display:flex;flex-wrap:wrap;align-items:center;gap:6px;padding:8px 10px;background:#17191c;color:#f5f0e6;font:600 12px/1.2 system-ui,sans-serif;border-bottom:1px solid rgba(217,181,109,.45)}
.odra-pv-bar b{color:#d9b56d;font-weight:700;margin-right:auto;letter-spacing:.04em;text-transform:uppercase}
.odra-pv-bar button{all:unset;cursor:pointer;padding:6px 10px;border-radius:999px;border:1px solid rgba(245,240,230,.25)}
.odra-pv-bar button[aria-pressed=true]{background:#d9b56d;color:#17191c;border-color:#d9b56d}
.odra-pv-bar button:focus-visible{outline:2px solid #d9b56d;outline-offset:2px}
.odra-pv-status{padding:6px 12px;background:#fff7e0;color:#5c4813;font:13px system-ui,sans-serif;border-bottom:1px solid #ecd9a4}
.featured-photo__caption{margin-top:.5rem;text-align:center;font-size:.85rem;color:rgb(23 25 28/.7)}
[data-ambient],.reveal{opacity:1!important;transform:none!important}
`;

function mountViewers(root: ParentNode) {
  root.querySelectorAll<HTMLElement>('.pgn-viewer[data-pgn]').forEach((el) => {
    if (el.dataset.mounted) return;
    el.dataset.mounted = '1';
    const start = () => {
      if (!el.isConnected || !el.clientWidth) return requestAnimationFrame(start);
      try {
        new GameViewer(el, el.dataset.pgn ?? '', 'hr', el.dataset.assets || `${BASE()}vendor/cm-chessboard/`).activate();
      } catch (e) {
        console.warn('PGN preview', e);
      }
    };
    start();
  });
}

/** opens the article inside the real website layout (menu, footer, scripts) in a new tab */
async function openFullPage(article: string) {
  const w = window.open('', '_blank');
  if (!w) return;
  w.document.write('<p style="font:16px system-ui;padding:2rem">Učitavanje pregleda…</p>');
  try {
    const home = await (await fetch(`${SITE()}novosti/`, { cache: 'no-cache' })).text();
    const doc = new DOMParser().parseFromString(home, 'text/html');
    const main = doc.querySelector('main');
    if (!main) throw new Error('no main');
    main.innerHTML = `<article>${article}</article>`;
    doc.title = `Pregled – ${doc.title}`;
    const base = doc.createElement('base');
    base.href = SITE();
    doc.head.prepend(base);
    const banner = doc.createElement('div');
    banner.setAttribute('style', 'position:fixed;left:12px;bottom:12px;z-index:99999;background:#17191c;color:#d9b56d;font:600 13px system-ui;padding:8px 14px;border-radius:999px;box-shadow:0 6px 24px -8px #000');
    banner.textContent = 'Pregled – nije objavljeno';
    doc.body.append(banner);
    // a blob: page (same origin) loads the site's stylesheets and scripts like a normal page would
    const url = URL.createObjectURL(new Blob([`<!doctype html>${doc.documentElement.outerHTML}`], { type: 'text/html' }));
    w.location.replace(url);
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } catch {
    w.document.body.innerHTML = '<p style="font:16px system-ui;padding:2rem">Pregled cijele stranice trenutačno nije dostupan. Koristite pregled u uređivaču.</p>';
  }
}

export function registerPreview(CMS: { React: MiniReact; registerPreviewTemplate: (n: string, c: unknown) => void; registerPreviewStyle: (s: string, o?: Record<string, unknown>) => void }, collection: string) {
  const React = CMS.React;
  const h = React.createElement;
  CMS.registerPreviewStyle(PREVIEW_CSS, { raw: true, collection });
  siteStylesheets().then((urls) => urls.forEach((u) => CMS.registerPreviewStyle(u, { collection })));

  function Preview(props: PreviewProps) {
    const data = (props.entry?.getIn?.(['data']) as AnyMap | undefined)?.toJS?.() as Record<string, unknown> | undefined ?? {};
    const ref = React.useRef<HTMLDivElement>(null);
    const [mode, setMode] = React.useState<'desktop' | 'mobile'>('desktop');
    const [tick, setTick] = React.useState(0);
    const img = String(data.image ?? '');
    // Sveltia's asset object becomes a blob:/https URL once the file is loaded – check again shortly if needed
    const featured = img ? pickUrl(props.getAsset(img), img) : '';
    React.useEffect(() => {
      if (!img || isUrl(featured) || tick > 40) return;
      const t = setTimeout(() => setTick((n: number) => n + 1), 250);
      return () => clearTimeout(t);
    }, [img, featured, tick]);

    let rendered = { html: '', badges: [] as string[] };
    let error = '';
    try {
      rendered = renderMarkdown(String(data.body ?? ''), { base: BASE(), featured: img });
    } catch (e) {
      error = (e as Error).message;
    }
    const html = articleHtml(data, rendered.html, rendered.badges, isUrl(featured) ? featured : '');

    React.useEffect(() => {
      const root = ref.current;
      if (!root) return;
      let pending = false;
      root.querySelectorAll<HTMLImageElement>('.prose img').forEach((im: HTMLImageElement) => {
        const src = im.dataset.src || im.getAttribute('src') || '';
        if (!src || isUrl(src)) return;
        im.dataset.src = src;
        im.removeAttribute('srcset');
        const u = pickUrl(props.getAsset(src), src);
        if (isUrl(u)) im.src = u;
        else {
          im.removeAttribute('src');
          pending = true;
        }
      });
      if (pending && tick <= 40) setTimeout(() => setTick((n: number) => n + 1), 250);
      mountViewers(root);
    });

    const frame = (props.window as Window & { frameElement?: HTMLElement | null })?.frameElement as HTMLElement | null;
    React.useEffect(() => {
      if (!frame) return;
      frame.style.maxWidth = mode === 'mobile' ? '390px' : '';
      frame.style.margin = mode === 'mobile' ? '0 auto' : '';
      frame.style.boxShadow = mode === 'mobile' ? '0 0 0 1px rgba(23,25,28,.15), 0 10px 30px -12px rgba(0,0,0,.4)' : '';
    }, [mode, frame]);

    const btn = (m: 'desktop' | 'mobile', label: string) => h('button', { type: 'button', 'aria-pressed': mode === m, onClick: () => setMode(m) }, label);
    return h(
      'div',
      { className: 'odra-pv' },
      h('div', { className: 'odra-pv-bar' }, h('b', null, 'Pregled članka'), frame ? btn('desktop', 'Računalo') : null, frame ? btn('mobile', 'Mobitel') : null,
        h('button', { type: 'button', onClick: () => openFullPage(html), title: 'Otvara pregled s izbornikom i podnožjem stranice u novoj kartici' }, 'Cijela stranica ↗')),
      data.draft ? h('div', { className: 'odra-pv-status' }, 'Skica – nakon spremanja neće biti vidljivo na stranici dok ne isključite „Skica”.') : null,
      error ? h('div', { className: 'odra-pv-status' }, `Tekst se ne može prikazati: ${error}`) : null,
      h('article', { ref, dangerouslySetInnerHTML: { __html: html } }),
    );
  }
  CMS.registerPreviewTemplate(collection, Preview);
}
