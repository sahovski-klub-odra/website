import type { Lang } from '../i18n/ui';
import { NEWS_GROUPS } from './news-groups';
import { categoriesFor, newsFilters, paginate, postsByLang, postsForListing, postSlug, slugify } from './blog';

export async function newsPages(lang: Lang, skipFirst = true) {
  const posts = await postsForListing(lang);
  const cats = await categoriesFor(lang);
  const filters = await newsFilters(lang);
  return paginate(posts)
    .filter((p) => !skipFirst || p.page > 1)
    .map(({ page, pages, items }) => ({
      params: { page: String(page) },
      props: {
        lang, posts: items, page, pages, filters,
      },
    }));
}

export async function firstNewsPage(lang: Lang) {
  return (await newsPages(lang, false))[0].props;
}

export async function categoryPages(lang: Lang) {
  const posts = await postsForListing(lang);
  const cats = await categoriesFor(lang);
  const filters = await newsFilters(lang);
  // a group (e.g. Otvaranja) has its own page listing the articles of all its categories; a group may
  // reuse the address of one of its categories (Arhiva starih članaka), so that category gets no separate page
  const lists = [
    ...NEWS_GROUPS.map((g) => ({ name: g.name, slug: g.slug, match: (s: string) => g.members.includes(s) })),
    ...cats.filter((c) => !NEWS_GROUPS.some((g) => g.slug === c.slug)).map((c) => ({ name: c.name, slug: c.slug, match: (s: string) => s === c.slug })),
  ];
  return lists.flatMap((list) => {
    const inList = posts.filter((p) => p.data.categories.some((c) => list.match(slugify(c))));
    if (!inList.length) return [];
    return paginate(inList).map(({ page, pages, items }) => ({
      params: { category: list.slug, page: page > 1 ? String(page) : undefined },
      props: {
        lang, posts: items, page, pages, filters, category: { name: list.name, slug: list.slug },
      },
    }));
  });
}

/** /novosti/oznaka/<tag>/ – every article with that tag (Oznake in the CMS), newest first */
export async function tagPages(lang: Lang) {
  const posts = await postsForListing(lang);
  const cats = await categoriesFor(lang);
  const filters = await newsFilters(lang);
  const tags = new Map<string, string>();
  for (const p of posts) for (const tag of p.data.tags) if (slugify(tag)) tags.set(slugify(tag), tags.get(slugify(tag)) ?? tag);
  return [...tags].flatMap(([slug, name]) => {
    const tagged = posts.filter((p) => p.data.tags.some((tg) => slugify(tg) === slug));
    return paginate(tagged).map(({ page, pages, items }) => ({
      params: { tag: slug, page: page > 1 ? String(page) : undefined },
      props: { lang, posts: items, page, pages, filters, category: { name, slug }, kind: 'tag' as const },
    }));
  });
}

export async function postPages(lang: Lang) {
  return (await postsByLang(lang)).map((post) => ({ params: { slug: postSlug(post) }, props: { post } }));
}
