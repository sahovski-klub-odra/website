import { getCollection, type CollectionEntry } from 'astro:content';
import { locales, type Lang } from '../i18n/ui';
import { newsPostPath } from '../i18n/routes';

export type Post = CollectionEntry<'blog'>;
export const PAGE_SIZE = 12;

export const postLang = (p: Post) => p.id.split('/')[0] as Lang;
export const postSlug = (p: Post) => p.id.split('/').slice(1).join('/');
export const postUrl = (p: Post) => newsPostPath(postLang(p), postSlug(p));

/** Production: hide drafts and future posts. `npm run dev`: show everything, so editors can check drafts. */
const isPublished = (p: Post) => import.meta.env.DEV || (!p.data.draft && p.data.pubDate <= new Date());
const byDate = (a: Post, b: Post) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf();

let cache: Post[] | null = null;
export async function allPosts(): Promise<Post[]> {
  cache ??= (await getCollection('blog', isPublished)).sort(byDate);
  return cache;
}

/** Articles are written in Croatian only; the English interface lists the same Croatian articles. */
export const contentLang = (_lang: Lang): Lang => 'hr';
export async function postsByLang(lang: Lang) {
  const l = contentLang(lang);
  return (await allPosts()).filter((p) => postLang(p) === l);
}

/** Homework (category "Domaća zadaća") lives under Škola šaha → Zadaća, not in the news. */
export const HOMEWORK_CATEGORY = 'domaca-zadaca';
export const isHomework = (p: Post) => p.data.categories.some((c) => slugify(c) === HOMEWORK_CATEGORY);

/** Posts shown in news listings, on the home page, in RSS and in related posts (homework excluded). */
export async function postsForListing(lang: Lang): Promise<Post[]> {
  return (await postsByLang(lang)).filter((p) => !isHomework(p));
}

/** Croatian-aware URL slug: "Ekipno prvenstvo Županije" → "ekipno-prvenstvo-zupanije" */
export function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/đ/g, 'd')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export async function categoriesFor(lang: Lang) {
  const map = new Map<string, { name: string; slug: string; count: number }>();
  for (const p of await postsForListing(lang)) {
    for (const c of p.data.categories) {
      const slug = slugify(c);
      const e = map.get(slug) ?? { name: c, slug, count: 0 };
      e.count++;
      map.set(slug, e);
    }
  }
  return [...map.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'hr'));
}

export interface NewsFilter { name: string; slug: string; count: number; kind: 'category' | 'tag' | 'group' }

/**
 * The filters of the news page: the main row (categories not in a group, groups, frequent tags) and, for
 * each group, its categories. See src/lib/news-groups.ts.
 */
export async function newsFilters(lang: Lang) {
  const { NEWS_GROUPS, MAIN_ORDER, groupOf } = await import('./news-groups');
  const posts = await postsForListing(lang);
  const cats = await categoriesFor(lang);
  const tags = await tagsFor(lang);
  const main: NewsFilter[] = [];
  for (const c of cats) if (!groupOf(c.slug)) main.push({ ...c, kind: 'category' });
  for (const g of NEWS_GROUPS) {
    const count = posts.filter((p) => p.data.categories.some((c) => g.members.includes(slugify(c)))).length;
    if (count) main.push({ name: g.name, slug: g.slug, count, kind: 'group' });
  }
  for (const tg of tags) main.push({ ...tg, kind: 'tag' });
  const key = (f: NewsFilter) => (f.kind === 'tag' ? `tag:${f.slug}` : f.slug);
  const rank = (f: NewsFilter) => { const i = MAIN_ORDER.indexOf(key(f)); return i < 0 ? MAIN_ORDER.length : i; };
  main.sort((a, b) => rank(a) - rank(b) || b.count - a.count || a.name.localeCompare(b.name, 'hr'));
  const groups = Object.fromEntries(
    NEWS_GROUPS.map((g) => [
      g.slug,
      {
        name: g.name,
        // the group's own old category (Arhiva starih članaka) is reached through "Sve", so it is not repeated
        members: cats.filter((c) => g.members.includes(c.slug) && c.slug !== g.slug).map((c) => ({ ...c, kind: 'category' as const })),
      },
    ]),
  );
  return { main, groups };
}

/** Tags used on at least `min` articles (e.g. "I. ekipa seniori") – shown as filters on the news page */
export async function tagsFor(lang: Lang, min = 3) {
  const map = new Map<string, { name: string; slug: string; count: number }>();
  for (const p of await postsForListing(lang)) {
    for (const tag of p.data.tags) {
      const slug = slugify(tag);
      if (!slug) continue;
      const e = map.get(slug) ?? { name: tag, slug, count: 0 };
      e.count++;
      map.set(slug, e);
    }
  }
  return [...map.values()].filter((t) => t.count >= min).sort((a, b) => a.name.localeCompare(b.name, 'hr'));
}

export async function relatedPosts(post: Post, limit = 3): Promise<Post[]> {
  // homework suggests other homework; news suggests news
  const pool = isHomework(post) ? (await postsByLang(postLang(post))).filter(isHomework) : await postsForListing(postLang(post));
  const cats = new Set(post.data.categories.map(slugify));
  const tags = new Set(post.data.tags.map(slugify));
  return pool
    .filter((p) => p.id !== post.id)
    .map((p) => {
      let score = 0;
      p.data.categories.forEach((c) => cats.has(slugify(c)) && (score += 2));
      p.data.tags.forEach((t) => tags.has(slugify(t)) && (score += 3));
      const ageDays = Math.abs(p.data.pubDate.valueOf() - post.data.pubDate.valueOf()) / 864e5;
      score += Math.max(0, 1 - ageDays / 365);
      return { p, score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((x) => x.p);
}

export function readingTime(body = ''): number {
  const words = body.replace(/!\[[^\]]*\]\([^)]*\)/g, '').split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

export function formatDate(d: Date, lang: Lang) {
  return new Intl.DateTimeFormat(locales[lang], {
    day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Zagreb',
  }).format(d);
}

/** Plain-text excerpt from Markdown, used for search and fallback descriptions. */
export function plainText(md = '', max = 600): string {
  return md
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[#>*_`~|-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

export function describe(p: Post, max = 180): string {
  if (p.data.description) return p.data.description;
  const t = plainText(p.body, max + 40);
  return t.length > max ? `${t.slice(0, max).replace(/\s+\S*$/, '')}…` : t;
}

export function paginate<T>(items: T[], size = PAGE_SIZE) {
  const pages = Math.max(1, Math.ceil(items.length / size));
  return Array.from({ length: pages }, (_, i) => ({ page: i + 1, pages, items: items.slice(i * size, (i + 1) * size) }));
}
