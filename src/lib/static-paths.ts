import type { Lang } from '../i18n/ui';
import { categoriesFor, tagsFor, paginate, postsByLang, postsForListing, postSlug, slugify } from './blog';

export async function newsPages(lang: Lang, skipFirst = true) {
  const posts = await postsForListing(lang);
  const cats = await categoriesFor(lang);
  const tagList = await tagsFor(lang);
  return paginate(posts)
    .filter((p) => !skipFirst || p.page > 1)
    .map(({ page, pages, items }) => ({
      params: { page: String(page) },
      props: {
        lang, posts: items, page, pages, categories: cats, tags: tagList,
      },
    }));
}

export async function firstNewsPage(lang: Lang) {
  return (await newsPages(lang, false))[0].props;
}

export async function categoryPages(lang: Lang) {
  const posts = await postsForListing(lang);
  const cats = await categoriesFor(lang);
  const tagList = await tagsFor(lang);
  return cats.flatMap((cat) => {
    const inCat = posts.filter((p) => p.data.categories.some((c) => slugify(c) === cat.slug));
    return paginate(inCat).map(({ page, pages, items }) => ({
      params: { category: cat.slug, page: page > 1 ? String(page) : undefined },
      props: {
        lang, posts: items, page, pages, categories: cats, tags: tagList, category: { name: cat.name, slug: cat.slug },
      },
    }));
  });
}

/** /novosti/oznaka/<tag>/ – every article with that tag (Oznake in the CMS), newest first */
export async function tagPages(lang: Lang) {
  const posts = await postsForListing(lang);
  const cats = await categoriesFor(lang);
  const tagList = await tagsFor(lang);
  const tags = new Map<string, string>();
  for (const p of posts) for (const tag of p.data.tags) if (slugify(tag)) tags.set(slugify(tag), tags.get(slugify(tag)) ?? tag);
  return [...tags].flatMap(([slug, name]) => {
    const tagged = posts.filter((p) => p.data.tags.some((tg) => slugify(tg) === slug));
    return paginate(tagged).map(({ page, pages, items }) => ({
      params: { tag: slug, page: page > 1 ? String(page) : undefined },
      props: { lang, posts: items, page, pages, categories: cats, tags: tagList, category: { name, slug }, kind: 'tag' as const },
    }));
  });
}

export async function postPages(lang: Lang) {
  return (await postsByLang(lang)).map((post) => ({ params: { slug: postSlug(post) }, props: { post } }));
}
