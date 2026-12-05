/**
 * Article Markdown → HTML in the browser, for the CMS preview.
 * Uses the SAME remark/rehype plugins as the website build (astro.config.mjs), so tables, chess games,
 * galleries, captions, YouTube embeds and the team/round badges look exactly like on the published page.
 * Only the image optimisation step of Astro is missing (the preview shows the original files).
 */
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import remarkRehype from 'remark-rehype';
import rehypeRaw from 'rehype-raw';
import rehypeStringify from 'rehype-stringify';
import { remarkArticleBadges } from '../../lib/remark-article-badges.mjs';
import { remarkPgn } from '../../lib/pgn/remark-pgn.mjs';
import { rehypeMatchTables } from '../../lib/rehype-match-tables.mjs';
import { rehypeOdra } from '../../lib/rehype-odra.mjs';

export interface Rendered {
  html: string;
  badges: string[];
}

/** remove the featured image from the body, like remark-featured-dedupe does on the website */
function dedupeFeatured(md: string, featured?: string): string {
  if (!featured) return md;
  const name = featured.replace(/^\.\//, '').split('/').pop() ?? '';
  if (!name) return md;
  const esc = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return md.replace(new RegExp(`^!\\[[^\\]]*\\]\\((?:\\./)?(?:[^)\\s]*/)?${esc}(?:\\s+"[^"]*")?\\)[ \\t]*$`, 'm'), '');
}

export function renderMarkdown(md: string, opts: { base?: string; featured?: string } = {}): Rendered {
  const base = opts.base ?? '/';
  const proc = unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkArticleBadges)
    .use(remarkPgn, { base, publicDir: '/public' })
    .use(remarkRehype, { allowDangerousHtml: true })
    .use(rehypeRaw)
    .use(rehypeMatchTables)
    .use(rehypeOdra, { base })
    .use(rehypeStringify);
  const file = proc.processSync(dedupeFeatured(md || '', opts.featured));
  const fm = (file.data as { astro?: { frontmatter?: { badges?: string[] } } }).astro?.frontmatter;
  return { html: String(file), badges: fm?.badges ?? [] };
}
